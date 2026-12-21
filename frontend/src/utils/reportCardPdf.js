import html2pdf from 'html2pdf.js';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import { downloadBlob, safeFileSegment } from './settlingInPdf';

/*
 * BIS report-card PDF exports, following the Settling In approach
 * (utils/settlingInPdf.js): render the report-card pages into a hidden
 * fixed-width area, capture each page with html2canvas, and assemble a
 * portrait US Letter PDF (one PDF per student, optionally zipped for
 * the class) matching the school's criteria documents.
 */

const PDF_MARGIN_MM = 10;
const PDF_CONTENT_WIDTH_MM = 195.9; // Letter portrait width (215.9mm) minus margins
const PDF_CONTENT_HEIGHT_MM = 259.4; // Letter portrait height (279.4mm) minus margins
const PDF_PAGE_OPTIONS = { unit: 'mm', format: 'letter', orientation: 'portrait' };
const PDF_OPTIONS = {
    margin: [PDF_MARGIN_MM, PDF_MARGIN_MM, PDF_MARGIN_MM, PDF_MARGIN_MM],
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
    },
    jsPDF: PDF_PAGE_OPTIONS,
    pagebreak: { mode: [] },
};

const studentIdentitySegments = (student = {}) => [
    student.rollNum !== null && student.rollNum !== undefined && String(student.rollNum).trim()
        ? `Roll-${student.rollNum}`
        : '',
    student.admissionNo,
    student.name,
].filter((value) => value !== null && value !== undefined && String(value).trim())
    .map(safeFileSegment);

const reportFilenameSegments = ({ className, termName, yearName } = {}) => [
    'Report-Card',
    className,
    termName,
    yearName,
].filter((value) => value !== null && value !== undefined && String(value).trim())
    .map(safeFileSegment);

export const reportCardStudentPdfFilename = (student, reportDetails) => [
    ...reportFilenameSegments(reportDetails),
    ...studentIdentitySegments(student),
].join('_') + '.pdf';

export const reportCardClassZipFilename = (reportDetails) => [
    ...reportFilenameSegments(reportDetails),
    'Student-PDFs',
].join('_') + '.zip';

const fitIntoContentBox = (canvas) => {
    const ratio = canvas.height / canvas.width;
    let width = PDF_CONTENT_WIDTH_MM;
    let height = width * ratio;
    if (height > PDF_CONTENT_HEIGHT_MM) {
        height = PDF_CONTENT_HEIGHT_MM;
        width = height / ratio;
    }
    return {
        x: PDF_MARGIN_MM + (PDF_CONTENT_WIDTH_MM - width) / 2,
        y: PDF_MARGIN_MM,
        width,
        height,
    };
};

export const createReportCardPdf = async (element) => {
    if (!element) throw new Error('The report card is not ready to export.');

    const pages = [...element.querySelectorAll('.report-card-pdf-page')];
    if (pages.length === 0) {
        throw new Error('The report card pages are not ready to export.');
    }

    const pdf = new jsPDF(PDF_PAGE_OPTIONS);
    for (let pageIndex = 0; pageIndex < pages.length; pageIndex += 1) {
        const canvas = await html2pdf()
            .set(PDF_OPTIONS)
            .from(pages[pageIndex])
            .toCanvas()
            .get('canvas');
        if (!canvas?.width || !canvas?.height) {
            throw new Error('Could not render a report-card page.');
        }

        if (pageIndex > 0) pdf.addPage('letter', 'portrait');
        const { x, y, width, height } = fitIntoContentBox(canvas);
        const pageImage = canvas.toDataURL(`image/${PDF_OPTIONS.image.type}`, PDF_OPTIONS.image.quality);
        pdf.addImage(pageImage, 'JPEG', x, y, width, height);
        canvas.width = 0;
        canvas.height = 0;
    }

    return pdf.output('blob');
};

const uniqueArchiveFilename = (filename, usedFilenames) => {
    const extensionIndex = filename.lastIndexOf('.');
    const basename = extensionIndex > 0 ? filename.slice(0, extensionIndex) : filename;
    const extension = extensionIndex > 0 ? filename.slice(extensionIndex) : '';
    let candidate = filename;
    let suffix = 2;
    while (usedFilenames.has(candidate.toLocaleLowerCase())) {
        candidate = `${basename}-${suffix}${extension}`;
        suffix += 1;
    }
    usedFilenames.add(candidate.toLocaleLowerCase());
    return candidate;
};

export const createReportCardPdfZip = async (entries, onProgress) => {
    if (!Array.isArray(entries) || entries.length === 0) {
        throw new Error('There are no student report cards to export.');
    }

    const zip = new JSZip();
    const usedFilenames = new Set();
    for (let index = 0; index < entries.length; index += 1) {
        const { element, filename } = entries[index];
        if (!element) throw new Error(`A report card is missing for student ${index + 1}.`);
        if (!filename) throw new Error(`A PDF filename is missing for student ${index + 1}.`);
        const pdf = await createReportCardPdf(element);
        zip.file(uniqueArchiveFilename(filename, usedFilenames), pdf);
        onProgress?.(index + 1, entries.length, 'pdfs');
    }

    return zip.generateAsync(
        { type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } },
        ({ percent }) => onProgress?.(entries.length, entries.length, 'archive', percent),
    );
};

export { downloadBlob };
