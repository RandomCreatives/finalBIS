import html2pdf from 'html2pdf.js';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import {
    createReportCardPdf,
    createReportCardPdfZip,
    reportCardClassZipFilename,
    reportCardStudentPdfFilename,
} from '../reportCardPdf';

jest.mock('html2pdf.js', () => jest.fn());
jest.mock('jspdf', () => ({ jsPDF: jest.fn() }));
jest.mock('jszip', () => jest.fn());

const makeReportCard = (pageCount = 2) => {
    const element = document.createElement('div');
    for (let index = 0; index < pageCount; index += 1) {
        const page = document.createElement('div');
        page.className = 'report-card-pdf-page';
        element.appendChild(page);
    }
    return element;
};

describe('Report Card PDF exports', () => {
    let pdfBlob;
    let zipBlob;
    let worker;
    let zip;
    let pdf;
    let sourceCanvases;

    beforeEach(() => {
        jest.restoreAllMocks();
        jest.clearAllMocks();
        pdfBlob = new Blob(['student-pdf'], { type: 'application/pdf' });
        zipBlob = new Blob(['class-zip'], { type: 'application/zip' });
        sourceCanvases = [
            { width: 600, height: 800, toDataURL: jest.fn().mockReturnValue('data:image/jpeg;base64,page') },
            { width: 600, height: 1200, toDataURL: jest.fn().mockReturnValue('data:image/jpeg;base64,page') },
            { width: 600, height: 800, toDataURL: jest.fn().mockReturnValue('data:image/jpeg;base64,page') },
            { width: 600, height: 1200, toDataURL: jest.fn().mockReturnValue('data:image/jpeg;base64,page') },
        ];
        let sourceCanvasIndex = 0;
        worker = {
            set: jest.fn().mockReturnThis(),
            from: jest.fn().mockReturnThis(),
            toCanvas: jest.fn().mockReturnThis(),
            get: jest.fn().mockImplementation(() => Promise.resolve(sourceCanvases[sourceCanvasIndex++])),
        };
        zip = {
            file: jest.fn(),
            generateAsync: jest.fn().mockImplementation(async (_options, onUpdate) => {
                onUpdate?.({ percent: 100 });
                return zipBlob;
            }),
        };
        pdf = {
            addPage: jest.fn(),
            addImage: jest.fn(),
            output: jest.fn().mockReturnValue(pdfBlob),
        };
        jest.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/jpeg;base64,page');
        html2pdf.mockReturnValue(worker);
        jsPDF.mockImplementation(() => pdf);
        JSZip.mockImplementation(() => zip);
    });

    test('renders every report-card page into a portrait A4 PDF fitted to the page', async () => {
        const element = makeReportCard(2);

        await expect(createReportCardPdf(element)).resolves.toBe(pdfBlob);

        expect(jsPDF).toHaveBeenCalledWith({ unit: 'mm', format: 'a4', orientation: 'portrait' });
        expect(worker.set).toHaveBeenCalledWith(expect.objectContaining({
            margin: [10, 10, 10, 10],
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
            pagebreak: { mode: [] },
        }));
        expect(pdf.addPage).toHaveBeenCalledTimes(1);
        expect(pdf.addPage).toHaveBeenCalledWith('a4', 'portrait');
        expect(pdf.addImage).toHaveBeenCalledTimes(2);
        // 600x800 fits the 190mm content width (height ~253mm).
        expect(pdf.addImage).toHaveBeenNthCalledWith(
            1, 'data:image/jpeg;base64,page', 'JPEG', 10, 10, 190, 190 * (800 / 600),
        );
        // 600x1200 is height-limited to 277mm and centred horizontally.
        expect(pdf.addImage).toHaveBeenNthCalledWith(
            2, 'data:image/jpeg;base64,page', 'JPEG', 35.75, 10, 138.5, 277,
        );
        expect(pdf.output).toHaveBeenCalledWith('blob');
    });

    test('puts a separate PDF for every student into the ZIP and reports progress', async () => {
        const entries = [
            { element: makeReportCard(2), filename: 'Report-Card_Abel.pdf' },
            { element: makeReportCard(2), filename: 'Report-Card_Bethlehem.pdf' },
        ];
        const progress = jest.fn();

        await expect(createReportCardPdfZip(entries, progress)).resolves.toBe(zipBlob);

        expect(zip.file).toHaveBeenNthCalledWith(1, entries[0].filename, pdfBlob);
        expect(zip.file).toHaveBeenNthCalledWith(2, entries[1].filename, pdfBlob);
        expect(progress).toHaveBeenNthCalledWith(1, 1, 2, 'pdfs');
        expect(progress).toHaveBeenNthCalledWith(2, 2, 2, 'pdfs');
        expect(progress).toHaveBeenLastCalledWith(2, 2, 'archive', 100);
    });

    test('keeps same-named students as separate ZIP files', async () => {
        const entries = [
            { element: makeReportCard(1), filename: 'Report-Card_Student.pdf' },
            { element: makeReportCard(1), filename: 'Report-Card_Student.pdf' },
        ];

        await createReportCardPdfZip(entries);

        expect(zip.file).toHaveBeenNthCalledWith(1, 'Report-Card_Student.pdf', pdfBlob);
        expect(zip.file).toHaveBeenNthCalledWith(2, 'Report-Card_Student-2.pdf', pdfBlob);
    });

    test('uses readable filenames and rejects missing export input', async () => {
        expect(reportCardStudentPdfFilename({
            name: 'Béthlehem Adera',
            admissionNo: 'BIS-102',
            rollNum: 1,
        }, {
            className: 'Year 3 - Blue',
            termName: 'Term 1',
            yearName: '2026/2027',
        })).toBe('Report-Card_Year-3-Blue_Term-1_2026-2027_Roll-1_BIS-102_Bethlehem-Adera.pdf');
        expect(reportCardClassZipFilename({
            className: 'Year 3 - Blue',
            termName: 'Term 1',
            yearName: '2026/2027',
        })).toBe('Report-Card_Year-3-Blue_Term-1_2026-2027_Student-PDFs.zip');

        await expect(createReportCardPdf(null)).rejects.toThrow('not ready to export');
        await expect(createReportCardPdf(document.createElement('div'))).rejects.toThrow('pages are not ready');
        await expect(createReportCardPdfZip([])).rejects.toThrow('no student report cards');
    });
});
