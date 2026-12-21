import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { CssBaseline } from '@mui/material';

import { ThemeProvider } from './theme';
import { AuthProvider } from './auth/AuthContext';
import RequireAuth from './auth/RequireAuth';
import AppLayout from './components/AppLayout';
import PwaInstallBanner from './components/PwaInstallBanner';
import { initLiveSync } from './utils/liveSync';

import Landing from './pages/Landing';
import DataCenter from './pages/DataCenter';
import Login from './pages/Login';
import PwaSignIn from './pages/PwaSignIn';
import PwaMainTeacherLogin from './pages/PwaMainTeacherLogin';
import PublicClasses from './pages/PublicClasses';
import PublicTeachers from './pages/PublicTeachers';
import PublicStudents from './pages/PublicStudents';
import PublicCalendar from './pages/PublicCalendar';
import ClassHome from './pages/ClassHome';
import SubjectHome from './pages/SubjectHome';
import SubjectLogin from './pages/SubjectLogin';
import SubjectTeacherLogin from './pages/SubjectTeacherLogin';
import LibrarianLogin from './pages/LibrarianLogin';
import NurseLogin from './pages/NurseLogin';
import TelegramEntry from './pages/TelegramEntry';

import Dashboard from './pages/Dashboard';
import Students from './pages/Students';
import Staff from './pages/Staff';
import StaffAssignment from './pages/StaffAssignment';
import Timetable from './pages/Timetable';
import Attendance from './pages/Attendance';
import Planning from './pages/Planning';
import Classes from './pages/Classes';
import Subjects from './pages/Subjects';
import Library from './pages/Library';
import Clinic from './pages/Clinic';
import Store from './pages/Store';
import Communications from './pages/Communications';
import Messages from './pages/Messages';
import Notices from './pages/Notices';
import Tasks from './pages/Tasks';
import DailyPlanner from './pages/DailyPlanner';
import Assignments from './pages/Assignments';
import Calendar from './pages/Calendar';
import Settings from './pages/Settings';
import Files from './pages/Files';
import Marksheets from './pages/Marksheets';
import ReportCards from './pages/ReportCards';
import StudentPortal from './pages/StudentPortal';
import PushNotifications from './pages/PushNotifications';

export default function App() {
    useEffect(() => {
        initLiveSync();
    }, []);

    return (
        <ThemeProvider>
            <CssBaseline />
            <BrowserRouter>
                <AuthProvider>
                    <Routes>
                        <Route path="/login" element={<Login />} />
                        <Route path="/pwa-sign-in" element={<PwaSignIn />} />
                        <Route path="/pwa-main-teacher-login" element={<PwaMainTeacherLogin />} />
                        <Route path="/teacher-login" element={<SubjectLogin />} />
                        <Route path="/subject-login" element={<SubjectTeacherLogin />} />
                        <Route path="/librarian-login" element={<LibrarianLogin />} />
                        <Route path="/nurse-login" element={<NurseLogin />} />
                        <Route path="/telegram-entry/:role" element={<TelegramEntry />} />

                        <Route
                            path="/app"
                            element={
                                <RequireAuth>
                                    <AppLayout />
                                </RequireAuth>
                            }
                        >
                            <Route index element={<Dashboard />} />
                            <Route path="students" element={<Students />} />
                            <Route
                                path="staff-assignment"
                                element={
                                    <RequireAuth roles={['admin']}>
                                        <StaffAssignment />
                                    </RequireAuth>
                                }
                            />
                            <Route path="staff" element={<Staff />} />
                            <Route path="timetable" element={<Timetable />} />
                            <Route path="attendance" element={<Attendance />} />
                            <Route path="planning" element={<Planning />} />
                            <Route path="classes" element={<Classes />} />
                            <Route path="subjects" element={<Subjects />} />
                            <Route path="library" element={<Library />} />
                            <Route path="clinic" element={<Clinic />} />
                            <Route path="store" element={<Store />} />
                            <Route path="communications" element={<Communications />} />
                            <Route path="messages" element={<Messages />} />
                            <Route path="notices" element={<Notices />} />
                            <Route path="tasks" element={<Tasks />} />
                            <Route
                                path="planner"
                                element={
                                    <RequireAuth roles={['main_teacher', 'subject_teacher']}>
                                        <DailyPlanner />
                                    </RequireAuth>
                                }
                            />
                            <Route path="assignments" element={<Assignments />} />
                            <Route path="calendar" element={<Calendar />} />
                            <Route path="settings" element={<Settings />} />
                            <Route path="files" element={<Files />} />
                            <Route path="marksheets" element={<Marksheets />} />
                            <Route
                                path="report-cards"
                                element={
                                    <RequireAuth roles={['admin', 'main_teacher', 'assistant_teacher', 'subject_teacher']}>
                                        <ReportCards />
                                    </RequireAuth>
                                }
                            />
                            <Route path="student-portal" element={<StudentPortal />} />
                            <Route
                                path="push-notifications"
                                element={
                                    <RequireAuth roles={['admin']}>
                                        <PushNotifications />
                                    </RequireAuth>
                                }
                            />
                        </Route>

                        <Route path="/" element={<Landing />} />
                        <Route path="/data-center" element={<DataCenter />} />
                        <Route path="/classes" element={<PublicClasses />} />
                        <Route path="/teachers" element={<PublicTeachers />} />
                        <Route path="/students" element={<PublicStudents />} />
                        <Route path="/calendar" element={<PublicCalendar />} />
                        <Route path="/class-home/:slug" element={<ClassHome />} />
                        <Route
                            path="/subject-home"
                            element={
                                <RequireAuth>
                                    <SubjectHome />
                                </RequireAuth>
                            }
                        />
                        <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                    <PwaInstallBanner />
                </AuthProvider>
            </BrowserRouter>
        </ThemeProvider>
    );
}
