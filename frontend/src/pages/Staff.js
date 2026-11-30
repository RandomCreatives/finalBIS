import { useState, useEffect } from 'react';
import {
    Alert, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton,
    Link, MenuItem, Paper, Snackbar, Stack, Table, TableBody, TableCell, TableContainer,
    TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import BlockIcon from '@mui/icons-material/Block';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import SendIcon from '@mui/icons-material/Send';
import LinkIcon from '@mui/icons-material/Link';
import LinkOffIcon from '@mui/icons-material/LinkOff';
import LockResetIcon from '@mui/icons-material/LockReset';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { userApi, authApi } from '../api/endpoints';
import useApi from '../hooks/useApi';
import { signInMeta } from '../utils/time';
import PageHeader from '../components/PageHeader';
import DataState from '../components/DataState';
import { useAuth } from '../auth/AuthContext';
import { fetchTelegramConfig, botChatUrl } from '../auth/telegram';

const ROLES = [
    { value: 'admin', label: 'Administrator' },
    { value: 'main_teacher', label: 'Main Teacher' },
    { value: 'assistant_teacher', label: 'Assistant Teacher' },
    { value: 'subject_teacher', label: 'Subject Teacher' },
    { value: 'store_manager', label: 'Store Manager' },
];

const EMPTY = { name: '', email: '', password: '', role: 'main_teacher' };

export default function Staff({ embedded = false } = {}) {
    const { user } = useAuth();
    const [dialog, setDialog] = useState(null);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState('');
    const [toast, setToast] = useState('');

    const [telegramDialog, setTelegramDialog] = useState(null);
    const [telegramId, setTelegramId] = useState('');
    const [telegramSaving, setTelegramSaving] = useState(false);
    const [telegramError, setTelegramError] = useState('');
    const [tgConfig, setTgConfig] = useState(null);

    useEffect(() => {
        let cancelled = false;
        fetchTelegramConfig().then((cfg) => {
            if (!cancelled) setTgConfig(cfg);
        });
        return () => {
            cancelled = true;
        };
    }, []);

    const staff = useApi(() => userApi.list(), [], { cacheKey: 'users-list' });

    const setField = (field) => (e) => setDialog((d) => ({ ...d, [field]: e.target.value }));

    const handleCreate = async () => {
        setSaving(true);
        setFormError('');
        try {
            await userApi.create({
                name: dialog.name.trim(),
                email: dialog.email.trim(),
                password: dialog.password,
                role: dialog.role,
            });
            setToast('Staff account created');
            setDialog(null);
            staff.reload();
        } catch (err) {
            setFormError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const toggleActive = async (member) => {
        try {
            if (member.isActive) {
                await userApi.deactivate(member.id);
                setToast(`${member.name} deactivated`);
            } else {
                await userApi.update(member.id, { isActive: true });
                setToast(`${member.name} reactivated`);
            }
            staff.reload();
        } catch (err) {
            setToast(err.message);
        }
    };

    const changeRole = async (member, role) => {
        try {
            await userApi.update(member.id, { role });
            setToast('Role updated');
            staff.reload();
        } catch (err) {
            setToast(err.message);
        }
    };

    const openTelegramLink = (member) => {
        setTelegramError('');
        setTelegramId(member.telegramId ? String(member.telegramId) : '');
        setTelegramDialog(member);
    };

    const saveTelegramLink = async () => {
        setTelegramSaving(true);
        setTelegramError('');
        try {
            await userApi.update(telegramDialog.id, { telegramId: telegramId.trim() || null });
            setToast('Telegram account linked');
            setTelegramDialog(null);
            staff.reload();
        } catch (err) {
            setTelegramError(err.message);
        } finally {
            setTelegramSaving(false);
        }
    };

    const unlinkTelegram = async (member) => {
        try {
            await userApi.update(member.id, { telegramId: null });
            setToast('Telegram account unlinked');
            staff.reload();
        } catch (err) {
            setToast(err.message);
        }
    };

    // "Reset to basic": reset a lost password back to the account's known
    // basic credential (BisNoc2026! for subject teachers, the class card
    // password for main teachers — the server decides).
    const [resetTarget, setResetTarget] = useState(null);
    const [resetBusy, setResetBusy] = useState(false);
    const [resetError, setResetError] = useState('');
    const [resetResult, setResetResult] = useState(null); // { name, message, basic }

    const openReset = (member) => {
        setResetError('');
        setResetTarget(member);
    };

    const confirmReset = async () => {
        setResetBusy(true);
        setResetError('');
        try {
            const res = await authApi.resetPassword(resetTarget.id);
            setResetResult({ name: resetTarget.name, message: res.message, basic: res.basic });
            setResetTarget(null);
        } catch (err) {
            setResetError(err.message || 'Reset failed. Please try again.');
        } finally {
            setResetBusy(false);
        }
    };

    const copyBasic = async () => {
        try {
            await navigator.clipboard.writeText(resetResult.basic);
            setToast('Copied to clipboard');
        } catch {
            setToast(resetResult.basic); // clipboard blocked — surface the value instead
        }
    };

    const rows = staff.data || [];
    const openCreate = () => { setFormError(''); setDialog({ ...EMPTY }); };
    const addStaffButton = (
        <Button variant="contained" startIcon={<PersonAddIcon />} onClick={openCreate}>
            Add staff
        </Button>
    );

    return (
        <>
            {embedded ? (
                <Stack direction="row" justifyContent="flex-end" sx={{ mb: 2 }}>
                    {addStaffButton}
                </Stack>
            ) : (
                <PageHeader
                    title="Staff"
                    subtitle="Accounts, roles and access."
                    action={addStaffButton}
                />
            )}

            <DataState
                loading={staff.loading}
                error={staff.error}
                empty={rows.length === 0}
                emptyMessage="No staff accounts yet."
            >
                <TableContainer component={Paper} variant="outlined">
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell>Name</TableCell>
                                <TableCell>Email</TableCell>
                                <TableCell>Role</TableCell>
                                <TableCell>Status</TableCell>
                                <TableCell>Telegram</TableCell>
                                <TableCell>Last sign-in</TableCell>
                                <TableCell align="right">Actions</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {rows.map((m) => {
                                const isSelf = m.id === user?.id;
                                return (
                                    <TableRow key={m.id} hover>
                                        <TableCell sx={{ fontWeight: 500 }}>
                                            {m.name}{isSelf && <Chip label="you" size="small" sx={{ ml: 1 }} />}
                                        </TableCell>
                                        <TableCell>{m.email}</TableCell>
                                        <TableCell>
                                            <TextField
                                                select size="small" variant="standard"
                                                value={m.role}
                                                disabled={isSelf}
                                                onChange={(e) => changeRole(m, e.target.value)}
                                                sx={{ minWidth: 165 }}
                                                InputProps={{ disableUnderline: isSelf }}
                                            >
                                                {ROLES.map((r) => (
                                                    <MenuItem key={r.value} value={r.value}>{r.label}</MenuItem>
                                                ))}
                                            </TextField>
                                        </TableCell>
                                        <TableCell>
                                            <Chip
                                                size="small"
                                                label={m.isActive ? 'Active' : 'Inactive'}
                                                color={m.isActive ? 'success' : 'default'}
                                                variant={m.isActive ? 'outlined' : 'filled'}
                                            />
                                        </TableCell>
                                        <TableCell>
                                            {m.telegramId ? (
                                                <Chip
                                                    size="small"
                                                    icon={<SendIcon fontSize="small" />}
                                                    label={m.telegramUsername ? `@${m.telegramUsername}` : `#${m.telegramId}`}
                                                    color="info"
                                                    variant="outlined"
                                                />
                                            ) : (
                                                <Typography variant="caption" color="text.secondary">Not linked</Typography>
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            {(() => {
                                                const meta = signInMeta(m.lastLoginAt);
                                                if (meta.tone === 'never') {
                                                    return (
                                                        <Chip size="small" color="warning" label="Never"
                                                            title={meta.title} sx={{ fontWeight: 700 }} />
                                                    );
                                                }
                                                return (
                                                    <Typography
                                                        variant="caption"
                                                        title={meta.title}
                                                        color={meta.tone === 'stale' ? 'warning.main' : 'text.secondary'}
                                                        sx={{ fontWeight: meta.tone === 'stale' ? 700 : 500 }}
                                                    >
                                                        {meta.text}
                                                    </Typography>
                                                );
                                            })()}
                                        </TableCell>
                                        <TableCell align="right">
                                            <Tooltip title={m.telegramId ? 'Change Telegram link' : 'Link Telegram account'}>
                                                <IconButton size="small" onClick={() => openTelegramLink(m)}>
                                                    {m.telegramId
                                                        ? <LinkIcon fontSize="small" color="primary" />
                                                        : <LinkIcon fontSize="small" />}
                                                </IconButton>
                                            </Tooltip>
                                            {m.telegramId && (
                                                <Tooltip title="Unlink Telegram">
                                                    <IconButton size="small" onClick={() => unlinkTelegram(m)}>
                                                        <LinkOffIcon fontSize="small" color="error" />
                                                    </IconButton>
                                                </Tooltip>
                                            )}
                                            {m.role !== 'admin' && (
                                                <Tooltip title="Reset password to basic">
                                                    <IconButton size="small" onClick={() => openReset(m)}
                                                        aria-label={`Reset password for ${m.name}`}>
                                                        <LockResetIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                            )}
                                            {!isSelf && (
                                                <Tooltip title={m.isActive ? 'Deactivate' : 'Reactivate'}>
                                                    <IconButton size="small" onClick={() => toggleActive(m)}>
                                                        {m.isActive
                                                            ? <BlockIcon fontSize="small" />
                                                            : <CheckCircleIcon fontSize="small" color="success" />}
                                                    </IconButton>
                                                </Tooltip>
                                            )}
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </TableContainer>
            </DataState>

            <Dialog open={Boolean(dialog)} onClose={() => setDialog(null)} maxWidth="xs" fullWidth>
                <DialogTitle>Add staff account</DialogTitle>
                <DialogContent>
                    {formError && <Alert severity="error" sx={{ mb: 2 }}>{formError}</Alert>}
                    <Stack spacing={2} sx={{ mt: 1 }}>
                        <TextField label="Full name" required fullWidth autoFocus
                            value={dialog?.name || ''} onChange={setField('name')} />
                        <TextField label="Email" type="email" required fullWidth
                            value={dialog?.email || ''} onChange={setField('email')} />
                        <TextField
                            label="Temporary password" type="password" required fullWidth
                            helperText="At least 10 characters. Ask them to change it after signing in."
                            value={dialog?.password || ''} onChange={setField('password')}
                        />
                        <TextField select label="Role" required fullWidth
                            value={dialog?.role || ''} onChange={setField('role')}>
                            {ROLES.map((r) => (
                                <MenuItem key={r.value} value={r.value}>{r.label}</MenuItem>
                            ))}
                        </TextField>
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setDialog(null)}>Cancel</Button>
                    <Button
                        variant="contained" onClick={handleCreate}
                        disabled={saving || !dialog?.name?.trim() || !dialog?.email?.trim() || (dialog?.password || '').length < 10}
                    >
                        Create
                    </Button>
                </DialogActions>
            </Dialog>

            <Dialog open={Boolean(telegramDialog)} onClose={() => setTelegramDialog(null)} maxWidth="xs" fullWidth>
                <DialogTitle>Link Telegram account</DialogTitle>
                <DialogContent>
                    {telegramError && <Alert severity="error" sx={{ mb: 2 }}>{telegramError}</Alert>}
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                        Easiest way: {telegramDialog?.name} signs in with their password, opens
                        <strong> Settings → Telegram Sign-in</strong> and taps the Telegram button there —
                        it links their account automatically.
                    </Typography>
                    {tgConfig?.enabled && (
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                            Share the school bot with them:{' '}
                            <Link href={botChatUrl(tgConfig.botUsername)} target="_blank" rel="noopener noreferrer">
                                {botChatUrl(tgConfig.botUsername)}
                            </Link>
                        </Typography>
                    )}
                    <TextField
                        label="Or enter their numeric Telegram user id"
                        fullWidth
                        autoFocus
                        value={telegramId}
                        onChange={(e) => setTelegramId(e.target.value)}
                        placeholder="e.g. 123456789"
                        helperText="Manual override — leave blank and save to unlink."
                    />
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setTelegramDialog(null)}>Cancel</Button>
                    <Button
                        variant="contained"
                        onClick={saveTelegramLink}
                        disabled={telegramSaving}
                    >
                        {telegramSaving ? 'Saving…' : 'Save'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* reset-to-basic: confirm */}
            <Dialog open={Boolean(resetTarget)} onClose={() => setResetTarget(null)} maxWidth="xs" fullWidth>
                <DialogTitle sx={{ fontWeight: 800, pb: 1 }}>
                    Reset {resetTarget?.name}’s password?
                </DialogTitle>
                <DialogContent>
                    {resetError && <Alert severity="error" sx={{ mb: 2 }}>{resetError}</Alert>}
                    <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.65 }}>
                        Their current password stops working immediately. The account is reset to
                        its basic password —
                        <strong>
                            {resetTarget?.role === 'main_teacher'
                                ? ' the class card password for their class'
                                : ' BisNoc2026!'}
                        </strong>
                        — and they set their own the next time they sign in.
                    </Typography>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2.5 }}>
                    <Button onClick={() => setResetTarget(null)} sx={{ textTransform: 'none' }}>Cancel</Button>
                    <Button onClick={confirmReset} variant="contained" color="error" disableElevation
                        disabled={resetBusy}
                        startIcon={<LockResetIcon sx={{ fontSize: 17 }} />}
                        sx={{ textTransform: 'none', fontWeight: 700 }}>
                        {resetBusy ? 'Resetting…' : 'Reset password'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* reset-to-basic: result (hand the basic to the teacher, once) */}
            <Dialog open={Boolean(resetResult)} onClose={() => setResetResult(null)} maxWidth="xs" fullWidth>
                <DialogTitle sx={{ fontWeight: 800, pb: 1 }}>Password reset</DialogTitle>
                <DialogContent>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2, lineHeight: 1.65 }}>
                        {resetResult?.message}
                    </Typography>
                    <Paper variant="outlined" sx={{
                        p: 2, borderRadius: 2, display: 'flex', alignItems: 'center', gap: 1.5,
                        bgcolor: (t) => (t.palette.mode === 'dark' ? '#0f172a' : '#f8fafc'),
                    }}>
                        <Typography sx={{
                            fontFamily: 'ui-monospace, monospace', fontWeight: 800, fontSize: 16,
                            letterSpacing: '.04em', flexGrow: 1, wordBreak: 'break-all',
                        }}>
                            {resetResult?.basic}
                        </Typography>
                        <Tooltip title="Copy">
                            <IconButton size="small" onClick={copyBasic}
                                aria-label="Copy basic password">
                                <ContentCopyIcon sx={{ fontSize: 17 }} />
                            </IconButton>
                        </Tooltip>
                    </Paper>
                    <Typography variant="caption" color="text.secondary"
                        sx={{ display: 'block', mt: 1.5, lineHeight: 1.55 }}>
                        Hand this to {resetResult?.name} in person or on Telegram — and remind them
                        to set their own password from Profile → Security.
                    </Typography>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2.5 }}>
                    <Button onClick={() => setResetResult(null)} variant="contained" disableElevation
                        sx={{ textTransform: 'none', fontWeight: 700 }}>
                        Done
                    </Button>
                </DialogActions>
            </Dialog>

            <Snackbar open={Boolean(toast)} autoHideDuration={3000}
                onClose={() => setToast('')} message={toast}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} />
        </>
    );
}
