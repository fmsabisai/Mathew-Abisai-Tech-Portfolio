import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  Calendar,
  Check,
  Clock,
  ExternalLink,
  FileSpreadsheet,
  Link2,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { PROFILE, UNAM_BRAND } from '../data/portfolio';
import { DriveAuthError } from '../lib/googleDrive';
import {
  appendSheetBooking,
  createBookingsSpreadsheet,
  DEFAULT_BOOKING_SHEET_TITLE,
  deleteSheetBookingRow,
  extractSpreadsheetId,
  findExistingBookingsSpreadsheet,
  getSpreadsheetMetadata,
  listSheetBookings,
  updateSheetBookingStatus,
  type BookingStatus,
  type ConnectedSpreadsheet,
  type SheetBooking,
} from '../lib/googleSheets';
import { GoogleSignInButton } from './GoogleSignInButton';

const SHEET_ID_STORAGE_KEY = 'unam-2027-bookings-sheet-id';

const SESSION_TYPES = [
  'Student Module Consultation',
  'Online Seminar / Guest Lecture',
  'Research & M.Eng. Collaboration',
  'Engineering Software Advisory',
];

const TIME_SLOTS = ['09:00 CAT', '10:30 CAT', '14:00 CAT', '15:30 CAT'];

interface PendingMutation {
  type: 'status' | 'delete';
  booking: SheetBooking;
  nextStatus?: BookingStatus;
}

interface BookMeSectionProps {
  user: User | null;
  accessToken: string | null;
  isSigningIn: boolean;
  onSignIn: () => void;
  onAuthExpired: (message: string) => void;
}

export function BookMeSection({
  user,
  accessToken,
  isSigningIn,
  onSignIn,
  onAuthExpired,
}: BookMeSectionProps) {
  // Booking Request Form State
  const [visitorName, setVisitorName] = useState('');
  const [visitorEmail, setVisitorEmail] = useState('');
  const [affiliation, setAffiliation] = useState('');
  const [sessionType, setSessionType] = useState(SESSION_TYPES[0]);
  const [preferredDate, setPreferredDate] = useState('2027-02-15');
  const [preferredTime, setPreferredTime] = useState(TIME_SLOTS[0]);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [isSubmittingBooking, setIsSubmittingBooking] = useState(false);

  // Connected Google Sheets State
  const [sheet, setSheet] = useState<ConnectedSpreadsheet | null>(null);
  const [bookings, setBookings] = useState<SheetBooking[]>([]);
  const [isConnectingSheet, setIsConnectingSheet] = useState(false);
  const [isLoadingRows, setIsLoadingRows] = useState(false);
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [needsReauth, setNeedsReauth] = useState(false);
  const [customSheetInput, setCustomSheetInput] = useState('');
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'All' | BookingStatus>('All');

  // Mandatory explicit confirmation dialog state for mutating/deleting Sheet rows
  const [pendingMutation, setPendingMutation] = useState<PendingMutation | null>(null);
  const [isApplyingMutation, setIsApplyingMutation] = useState(false);

  const loadBookingsForSheet = useCallback(
    async (token: string, targetSheet: ConnectedSpreadsheet) => {
      setIsLoadingRows(true);
      setSheetError(null);
      setNeedsReauth(false);
      try {
        const rows = await listSheetBookings(token, targetSheet);
        setBookings(rows);
      } catch (err) {
        if (err instanceof DriveAuthError) {
          setNeedsReauth(true);
          setSheetError(err.message);
          onAuthExpired(err.message);
        } else {
          setSheetError(err instanceof Error ? err.message : 'Failed to load bookings.');
        }
      } finally {
        setIsLoadingRows(false);
      }
    },
    [onAuthExpired]
  );

  // Auto-discover saved or existing UNAM 2027 Bookings spreadsheet upon sign-in
  useEffect(() => {
    if (!user || !accessToken) {
      setSheet(null);
      setBookings([]);
      setSheetError(null);
      setNeedsReauth(false);
      return;
    }

    let cancelled = false;
    const initSheet = async () => {
      setIsConnectingSheet(true);
      setSheetError(null);
      setNeedsReauth(false);
      try {
        let savedId: string | null = null;
        try {
          savedId = localStorage.getItem(SHEET_ID_STORAGE_KEY);
        } catch {
          savedId = null;
        }

        let targetId = savedId;
        if (!targetId) {
          targetId = await findExistingBookingsSpreadsheet(accessToken);
        }

        if (targetId && !cancelled) {
          const meta = await getSpreadsheetMetadata(accessToken, targetId);
          if (!cancelled) {
            setSheet(meta);
            try {
              localStorage.setItem(SHEET_ID_STORAGE_KEY, meta.spreadsheetId);
            } catch {
              // Ignore storage error
            }
            await loadBookingsForSheet(accessToken, meta);
          }
        }
      } catch (err) {
        if (!cancelled) {
          if (err instanceof DriveAuthError) {
            setNeedsReauth(true);
            setSheetError(err.message);
          } else {
            // If a previously saved sheet was deleted, clear stored ID cleanly
            try {
              localStorage.removeItem(SHEET_ID_STORAGE_KEY);
            } catch {
              // Ignore
            }
            setSheet(null);
          }
        }
      } finally {
        if (!cancelled) setIsConnectingSheet(false);
      }
    };

    void initSheet();
    return () => {
      cancelled = true;
    };
  }, [user, accessToken, loadBookingsForSheet]);

  const handleCreateSpreadsheet = async () => {
    if (!accessToken) return;
    setIsConnectingSheet(true);
    setSheetError(null);
    setNeedsReauth(false);
    try {
      const created = await createBookingsSpreadsheet(accessToken);
      setSheet(created);
      setBookings([]);
      try {
        localStorage.setItem(SHEET_ID_STORAGE_KEY, created.spreadsheetId);
      } catch {
        // Ignore
      }
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setNeedsReauth(true);
        setSheetError(err.message);
        onAuthExpired(err.message);
      } else {
        setSheetError(
          err instanceof Error ? err.message : 'Unable to create Google Sheets spreadsheet.'
        );
      }
    } finally {
      setIsConnectingSheet(false);
    }
  };

  const handleLinkCustomSpreadsheet = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    const parsedId = extractSpreadsheetId(customSheetInput);
    if (!parsedId) {
      setSheetError('Please paste a valid Google Sheets URL or spreadsheet ID.');
      return;
    }
    setIsConnectingSheet(true);
    setSheetError(null);
    setNeedsReauth(false);
    try {
      const meta = await getSpreadsheetMetadata(accessToken, parsedId);
      setSheet(meta);
      setShowLinkInput(false);
      setCustomSheetInput('');
      try {
        localStorage.setItem(SHEET_ID_STORAGE_KEY, meta.spreadsheetId);
      } catch {
        // Ignore
      }
      await loadBookingsForSheet(accessToken, meta);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setNeedsReauth(true);
        setSheetError(err.message);
        onAuthExpired(err.message);
      } else {
        setSheetError(
          err instanceof Error ? err.message : 'Could not open that Google Spreadsheet.'
        );
      }
    } finally {
      setIsConnectingSheet(false);
    }
  };

  const handleBookingSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!visitorName.trim() || !visitorEmail.trim() || !preferredDate) {
      setFormError('Please provide your name, email address, and preferred date.');
      return;
    }

    if (!accessToken || !sheet) {
      setFormError(
        'Connect Google Sheets on the right first so your booking is recorded directly in the 2027 UNAM Bookings spreadsheet.'
      );
      return;
    }

    setIsSubmittingBooking(true);
    try {
      const created = await appendSheetBooking(accessToken, sheet, {
        visitorName,
        visitorEmail,
        affiliation: affiliation || 'University of Namibia',
        sessionType,
        preferredDate,
        preferredTime,
        notes,
      });

      setFormSuccess(
        `Booking ${created.bookingId} saved directly to "${sheet.title}" (${preferredDate} · ${preferredTime}).`
      );
      setVisitorName('');
      setVisitorEmail('');
      setAffiliation('');
      setNotes('');
      await loadBookingsForSheet(accessToken, sheet);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setNeedsReauth(true);
        setFormError(err.message);
        onAuthExpired(err.message);
      } else {
        setFormError(err instanceof Error ? err.message : 'Could not save booking to Sheets.');
      }
    } finally {
      setIsSubmittingBooking(false);
    }
  };

  const handleExecuteConfirmedMutation = async () => {
    if (!pendingMutation || !accessToken || !sheet) return;
    setIsApplyingMutation(true);
    setSheetError(null);
    try {
      if (pendingMutation.type === 'status' && pendingMutation.nextStatus) {
        await updateSheetBookingStatus(
          accessToken,
          sheet,
          pendingMutation.booking.rowNumber,
          pendingMutation.nextStatus
        );
      } else if (pendingMutation.type === 'delete') {
        await deleteSheetBookingRow(accessToken, sheet, pendingMutation.booking.rowNumber);
      }
      setPendingMutation(null);
      await loadBookingsForSheet(accessToken, sheet);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setNeedsReauth(true);
        setSheetError(err.message);
        onAuthExpired(err.message);
      } else {
        setSheetError(err instanceof Error ? err.message : 'Failed to update Google Sheet.');
      }
      setPendingMutation(null);
    } finally {
      setIsApplyingMutation(false);
    }
  };

  const filteredBookings = useMemo(() => {
    if (statusFilter === 'All') return bookings;
    return bookings.filter((b) => b.status === statusFilter);
  }, [bookings, statusFilter]);

  const counts = useMemo(
    () => ({
      All: bookings.length,
      Pending: bookings.filter((b) => b.status === 'Pending').length,
      Confirmed: bookings.filter((b) => b.status === 'Confirmed').length,
      Cancelled: bookings.filter((b) => b.status === 'Cancelled').length,
    }),
    [bookings]
  );

  return (
    <section
      id="book-me"
      className="scroll-mt-20 border-b border-[#E2E2E5] py-16 md:py-24 dark:border-[#27272A]"
    >
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#B8141A] dark:text-[#FEC017]">
              Book Me · {UNAM_BRAND.academicYear} · Google Sheets Scheduling
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#1D1D1F] sm:text-3xl dark:text-[#F4F4F5]">
              Book a Consultation or Seminar Session
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
              Schedule student consultations, online seminar invitations, or engineering advisory
              meetings with {PROFILE.name}. All bookings sync directly with your Google Sheets
              ledger for transparent status tracking.
            </p>
          </div>

          {sheet && (
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <a
                href={sheet.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#E2E2E5] bg-white px-3 font-medium text-[#1D1D1F] transition-colors hover:border-[#E11B22] hover:text-[#B8141A] whitespace-nowrap dark:border-[#27272A] dark:bg-[#161619] dark:text-[#F4F4F5] dark:hover:border-[#FEC017]"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#0F9D58]" />
                Open in Google Sheets
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-12">
          {/* Left Column: Book Me Scheduling Form */}
          <div className="lg:col-span-5">
            <div className="rounded-lg border border-[#E2E2E5] bg-white p-6 dark:border-[#27272A] dark:bg-[#161619]">
              <h3 className="font-display text-lg font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
                New Booking Request
              </h3>
              <p className="mt-1 text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
                {sheet
                  ? `Saves directly to "${sheet.title}" (${sheet.sheetName}).`
                  : 'Connect Google Sheets on the right to save bookings directly into your spreadsheet.'}
              </p>

              <form onSubmit={handleBookingSubmit} className="mt-5 space-y-4" noValidate>
                <div>
                  <span className="block text-xs font-medium text-[#1D1D1F] dark:text-[#E4E4E7]">
                    Session Type
                  </span>
                  <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {SESSION_TYPES.map((type) => {
                      const active = sessionType === type;
                      return (
                        <button
                          key={type}
                          type="button"
                          onClick={() => setSessionType(type)}
                          className={`min-h-[38px] rounded-md border px-3 py-2 text-left text-xs font-medium transition-colors ${
                            active
                              ? 'border-[#E11B22] bg-[#E11B22] text-white'
                              : 'border-[#E2E2E5] bg-[#F6F6F7] text-[#1D1D1F] hover:border-[#6D6F71] dark:border-[#27272A] dark:bg-[#0D0D0F] dark:text-[#E4E4E7]'
                          }`}
                        >
                          {type}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="book-name"
                      className="block text-xs font-medium text-[#1D1D1F] dark:text-[#E4E4E7]"
                    >
                      Your Name
                    </label>
                    <input
                      id="book-name"
                      type="text"
                      required
                      value={visitorName}
                      onChange={(e) => setVisitorName(e.target.value)}
                      placeholder="Full name"
                      className="mt-1.5 h-10 w-full rounded-md border border-[#E2E2E5] bg-white px-3 text-sm text-[#1D1D1F] placeholder:text-[#6D6F71]/70 focus:border-[#E11B22] focus:outline-none dark:border-[#27272A] dark:bg-[#0D0D0F] dark:text-[#F4F4F5] dark:focus:border-[#FEC017]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="book-email"
                      className="block text-xs font-medium text-[#1D1D1F] dark:text-[#E4E4E7]"
                    >
                      Email Address
                    </label>
                    <input
                      id="book-email"
                      type="email"
                      required
                      value={visitorEmail}
                      onChange={(e) => setVisitorEmail(e.target.value)}
                      placeholder="name@unam.na"
                      className="mt-1.5 h-10 w-full rounded-md border border-[#E2E2E5] bg-white px-3 text-sm text-[#1D1D1F] placeholder:text-[#6D6F71]/70 focus:border-[#E11B22] focus:outline-none dark:border-[#27272A] dark:bg-[#0D0D0F] dark:text-[#F4F4F5] dark:focus:border-[#FEC017]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="book-affiliation"
                    className="block text-xs font-medium text-[#1D1D1F] dark:text-[#E4E4E7]"
                  >
                    Student Number / Department / Organization
                  </label>
                  <input
                    id="book-affiliation"
                    type="text"
                    value={affiliation}
                    onChange={(e) => setAffiliation(e.target.value)}
                    placeholder="e.g. B.Sc. Mechanical Eng. Year 2 / SEBE"
                    className="mt-1.5 h-10 w-full rounded-md border border-[#E2E2E5] bg-white px-3 text-sm text-[#1D1D1F] placeholder:text-[#6D6F71]/70 focus:border-[#E11B22] focus:outline-none dark:border-[#27272A] dark:bg-[#0D0D0F] dark:text-[#F4F4F5] dark:focus:border-[#FEC017]"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="book-date"
                      className="block text-xs font-medium text-[#1D1D1F] dark:text-[#E4E4E7]"
                    >
                      Preferred Date (2027)
                    </label>
                    <div className="relative mt-1.5">
                      <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6D6F71]" />
                      <input
                        id="book-date"
                        type="date"
                        required
                        value={preferredDate}
                        onChange={(e) => setPreferredDate(e.target.value)}
                        className="h-10 w-full rounded-md border border-[#E2E2E5] bg-white pl-9 pr-3 font-mono text-xs text-[#1D1D1F] focus:border-[#E11B22] focus:outline-none dark:border-[#27272A] dark:bg-[#0D0D0F] dark:text-[#F4F4F5] dark:focus:border-[#FEC017]"
                      />
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-[#1D1D1F] dark:text-[#E4E4E7]">
                      Time Slot (Namibia CAT)
                    </span>
                    <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                      {TIME_SLOTS.map((slot) => {
                        const active = preferredTime === slot;
                        return (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => setPreferredTime(slot)}
                            className={`h-9 rounded-md border font-mono text-[11px] font-medium transition-colors whitespace-nowrap ${
                              active
                                ? 'border-[#FEC017] bg-[#FEC017] text-[#1D1D1F]'
                                : 'border-[#E2E2E5] bg-[#F6F6F7] text-[#1D1D1F] hover:border-[#6D6F71] dark:border-[#27272A] dark:bg-[#0D0D0F] dark:text-[#E4E4E7]'
                            }`}
                          >
                            {slot}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="book-notes"
                    className="block text-xs font-medium text-[#1D1D1F] dark:text-[#E4E4E7]"
                  >
                    Agenda / Module Notes
                  </label>
                  <textarea
                    id="book-notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Briefly describe the topic, module code (e.g. CP-1, CP-2), or seminar request..."
                    className="mt-1.5 w-full rounded-md border border-[#E2E2E5] bg-white p-3 text-sm text-[#1D1D1F] placeholder:text-[#6D6F71]/70 focus:border-[#E11B22] focus:outline-none dark:border-[#27272A] dark:bg-[#0D0D0F] dark:text-[#F4F4F5] dark:focus:border-[#FEC017]"
                  />
                </div>

                {formError && (
                  <p role="alert" className="text-xs font-medium text-[#B8141A] dark:text-[#FCA5A5]">
                    {formError}
                  </p>
                )}

                {formSuccess && (
                  <p
                    role="status"
                    className="rounded-md bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                  >
                    {formSuccess}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSubmittingBooking || !sheet}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-[#E11B22] px-5 text-sm font-medium text-white transition-colors hover:bg-[#B8141A] disabled:cursor-not-allowed disabled:opacity-55 whitespace-nowrap"
                >
                  <Clock className="h-4 w-4" />
                  {isSubmittingBooking
                    ? 'Saving to Google Sheets...'
                    : sheet
                      ? 'Book Session & Save to Google Sheet'
                      : 'Connect Google Sheets to Book'}
                </button>
              </form>
            </div>
          </div>

          {/* Right Column: Live Google Sheets Booking Ledger */}
          <div className="lg:col-span-7">
            <div className="flex h-full flex-col rounded-lg border border-[#E2E2E5] bg-[#F6F6F7]/70 p-6 dark:border-[#27272A] dark:bg-[#161619]">
              {!user || !accessToken ? (
                /* Signed-Out Google Sheets Connect Screen */
                <div className="flex flex-1 flex-col justify-center py-6">
                  <p className="font-mono text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
                    Google Sheets · Live Booking Management
                  </p>
                  <h3 className="mt-2 font-display text-xl font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
                    Connect Google Sheets to manage your 2027 bookings
                  </h3>
                  <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
                    Sign in with Google to automatically connect or create your{' '}
                    <strong className="font-medium text-[#1D1D1F] dark:text-[#F4F4F5]">
                      {DEFAULT_BOOKING_SHEET_TITLE}
                    </strong>{' '}
                    spreadsheet. Every booking request appends cleanly as a structured row, and you
                    can confirm, reschedule, cancel, or remove entries with explicit confirmation.
                  </p>
                  <div className="mt-6">
                    <GoogleSignInButton
                      onClick={onSignIn}
                      disabled={isSigningIn}
                      label={isSigningIn ? 'Connecting Google Sheets...' : 'Sign in with Google'}
                    />
                  </div>
                </div>
              ) : isConnectingSheet ? (
                <div className="space-y-4 py-6">
                  <div className="flex items-center gap-3 text-sm text-[#6D6F71] dark:text-[#A1A1AA]">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#E11B22] border-t-transparent" />
                    Connecting to your Google Sheets booking ledger...
                  </div>
                  <div className="space-y-2.5">
                    {Array.from({ length: 3 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="h-16 animate-pulse rounded-md bg-[#E9E9EB] dark:bg-[#27272A]"
                      />
                    ))}
                  </div>
                </div>
              ) : !sheet ? (
                /* Signed in, no sheet created/linked yet */
                <div className="flex flex-1 flex-col justify-center py-4">
                  <p className="font-mono text-xs text-[#B8141A] dark:text-[#FEC017]">
                    Google Sheets Ready · Select or Create Ledger
                  </p>
                  <h3 className="mt-2 font-display text-xl font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
                    Set up your 2027 UNAM Bookings Spreadsheet
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
                    Create a dedicated formatted spreadsheet in your Google Drive, or link an
                    existing Google Sheet URL to start recording and managing appointments.
                  </p>

                  {sheetError && (
                    <div
                      role="alert"
                      className="mt-4 rounded-md border border-[#E11B22]/30 bg-[#E11B22]/5 p-3.5 text-xs text-[#B8141A] dark:text-[#FCA5A5]"
                    >
                      {sheetError}
                      {needsReauth && (
                        <div className="mt-3">
                          <GoogleSignInButton onClick={onSignIn} label="Re-authorize Google Sheets" />
                        </div>
                      )}
                    </div>
                  )}

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={handleCreateSpreadsheet}
                      className="inline-flex h-10 items-center gap-2 rounded-md bg-[#E11B22] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#B8141A] whitespace-nowrap"
                    >
                      <Plus className="h-4 w-4" />
                      Create &quot;UNAM 2027 Bookings&quot; Sheet
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowLinkInput((prev) => !prev)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-md border border-[#E2E2E5] bg-white px-4 text-xs font-medium text-[#1D1D1F] hover:border-[#1D1D1F] whitespace-nowrap dark:border-[#27272A] dark:bg-[#0D0D0F] dark:text-[#F4F4F5]"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      Link Existing Sheet URL
                    </button>
                  </div>

                  {showLinkInput && (
                    <form onSubmit={handleLinkCustomSpreadsheet} className="mt-4 flex gap-2">
                      <input
                        type="text"
                        value={customSheetInput}
                        onChange={(e) => setCustomSheetInput(e.target.value)}
                        placeholder="Paste Google Sheets URL or Spreadsheet ID..."
                        className="h-10 flex-1 rounded-md border border-[#E2E2E5] bg-white px-3 text-xs text-[#1D1D1F] focus:border-[#E11B22] focus:outline-none dark:border-[#27272A] dark:bg-[#0D0D0F] dark:text-[#F4F4F5]"
                      />
                      <button
                        type="submit"
                        className="h-10 rounded-md bg-[#1D1D1F] px-4 text-xs font-medium text-white hover:bg-[#E11B22] whitespace-nowrap dark:bg-[#27272A]"
                      >
                        Connect
                      </button>
                    </form>
                  )}
                </div>
              ) : (
                /* Connected Live Google Sheet Bookings Ledger */
                <div className="flex flex-1 flex-col">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E2E5] pb-4 dark:border-[#27272A]">
                    <div>
                      <p className="font-mono text-[11px] text-[#6D6F71] dark:text-[#A1A1AA]">
                        Connected Spreadsheet · Tab: {sheet.sheetName}
                      </p>
                      <h3 className="mt-0.5 font-display text-base font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
                        {sheet.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => loadBookingsForSheet(accessToken, sheet)}
                        disabled={isLoadingRows}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#E2E2E5] bg-white px-2.5 text-xs font-medium text-[#1D1D1F] hover:border-[#E11B22] whitespace-nowrap dark:border-[#27272A] dark:bg-[#0D0D0F] dark:text-[#F4F4F5]"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${isLoadingRows ? 'animate-spin' : ''}`} />
                        Refresh
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowLinkInput((prev) => !prev)}
                        className="inline-flex h-8 items-center rounded-md border border-[#E2E2E5] bg-white px-2.5 text-xs font-medium text-[#6D6F71] hover:text-[#1D1D1F] whitespace-nowrap dark:border-[#27272A] dark:bg-[#0D0D0F] dark:text-[#A1A1AA]"
                      >
                        Switch Sheet
                      </button>
                    </div>
                  </div>

                  {showLinkInput && (
                    <form
                      onSubmit={handleLinkCustomSpreadsheet}
                      className="mt-3 flex items-center gap-2 border-b border-[#E2E2E5] pb-3 dark:border-[#27272A]"
                    >
                      <input
                        type="text"
                        value={customSheetInput}
                        onChange={(e) => setCustomSheetInput(e.target.value)}
                        placeholder="Paste another Google Sheets URL or ID..."
                        className="h-9 flex-1 rounded-md border border-[#E2E2E5] bg-white px-3 text-xs text-[#1D1D1F] dark:border-[#27272A] dark:bg-[#0D0D0F] dark:text-[#F4F4F5]"
                      />
                      <button
                        type="submit"
                        className="h-9 rounded-md bg-[#E11B22] px-3 text-xs font-medium text-white whitespace-nowrap"
                      >
                        Link
                      </button>
                    </form>
                  )}

                  {/* Status Filter Controls */}
                  <div className="mt-4 flex flex-wrap items-center gap-1 rounded-md bg-white p-1 border border-[#E2E2E5] dark:border-[#27272A] dark:bg-[#0D0D0F]">
                    {(['All', 'Pending', 'Confirmed', 'Cancelled'] as const).map((st) => {
                      const active = statusFilter === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setStatusFilter(st)}
                          className={`min-h-[32px] rounded px-3 py-1 text-xs font-medium tabular-nums transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[#E11B22] text-white'
                              : 'text-[#6D6F71] hover:text-[#1D1D1F] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]'
                          }`}
                        >
                          {st} ({counts[st]})
                        </button>
                      );
                    })}
                  </div>

                  {sheetError && (
                    <div
                      role="alert"
                      className="mt-4 flex flex-col justify-between gap-3 rounded-md border border-[#E11B22]/30 bg-[#E11B22]/5 p-4 text-xs text-[#B8141A] sm:flex-row sm:items-center dark:text-[#FCA5A5]"
                    >
                      <span>{sheetError}</span>
                      {needsReauth ? (
                        <GoogleSignInButton onClick={onSignIn} label="Sign in again" />
                      ) : (
                        <button
                          type="button"
                          onClick={() => loadBookingsForSheet(accessToken, sheet)}
                          className="h-8 rounded-md bg-[#E11B22] px-3 text-xs font-medium text-white whitespace-nowrap"
                        >
                          Retry
                        </button>
                      )}
                    </div>
                  )}

                  {/* Loading Skeletons */}
                  {isLoadingRows && bookings.length === 0 ? (
                    <div className="mt-4 space-y-3">
                      {Array.from({ length: 3 }).map((_, idx) => (
                        <div
                          key={idx}
                          className="h-20 animate-pulse rounded-md bg-[#E9E9EB] dark:bg-[#27272A]"
                        />
                      ))}
                    </div>
                  ) : filteredBookings.length === 0 ? (
                    /* Real Empty State */
                    <div className="mt-6 flex flex-1 flex-col items-center justify-center rounded-md border border-dashed border-[#E2E2E5] bg-white/70 px-6 py-12 text-center dark:border-[#27272A] dark:bg-[#0D0D0F]/50">
                      <FileSpreadsheet className="h-7 w-7 text-[#6D6F71]" />
                      <h4 className="mt-3 text-sm font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
                        {bookings.length === 0
                          ? 'No bookings recorded in this Google Sheet yet'
                          : `No ${statusFilter.toLowerCase()} bookings`}
                      </h4>
                      <p className="mt-1 max-w-sm text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
                        Submit a booking using the form on the left and it will immediately appear
                        here and inside your Google Sheets ledger.
                      </p>
                    </div>
                  ) : (
                    /* Live Google Sheets Booking Rows */
                    <div className="mt-4 max-h-[460px] space-y-3 overflow-y-auto pr-1">
                      {filteredBookings.map((booking) => (
                        <article
                          key={`${booking.bookingId}-${booking.rowNumber}`}
                          className="rounded-md border border-[#E2E2E5] bg-white p-4 dark:border-[#27272A] dark:bg-[#0D0D0F]"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                                <span className="font-mono font-medium text-[#6D6F71] dark:text-[#A1A1AA]">
                                  {booking.bookingId}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={`font-semibold ${
                                    booking.status === 'Confirmed'
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : booking.status === 'Cancelled'
                                        ? 'text-[#B8141A] dark:text-[#FCA5A5]'
                                        : 'text-amber-700 dark:text-[#FEC017]'
                                  }`}
                                >
                                  {booking.status}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums text-[#1D1D1F] dark:text-[#E4E4E7]">
                                  {booking.preferredDate} · {booking.preferredTime}
                                </span>
                              </div>
                              <h4 className="mt-1 text-sm font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
                                {booking.visitorName}{' '}
                                <span className="font-normal text-[#6D6F71] dark:text-[#A1A1AA]">
                                  — {booking.sessionType}
                                </span>
                              </h4>
                              <p className="mt-0.5 text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
                                {booking.visitorEmail}
                                {booking.affiliation ? ` · ${booking.affiliation}` : ''}
                              </p>
                              {booking.notes && (
                                <p className="mt-2 text-xs leading-relaxed text-[#1D1D1F]/85 dark:text-[#E4E4E7]/85">
                                  {booking.notes}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-[#E2E2E5] pt-3 dark:border-[#27272A]">
                            {booking.status !== 'Confirmed' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPendingMutation({
                                    type: 'status',
                                    booking,
                                    nextStatus: 'Confirmed',
                                  })
                                }
                                className="inline-flex h-8 items-center gap-1 rounded bg-emerald-700 px-2.5 text-[11px] font-medium text-white hover:bg-emerald-800 whitespace-nowrap"
                              >
                                <Check className="h-3 w-3" />
                                Confirm
                              </button>
                            )}
                            {booking.status !== 'Rescheduled' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPendingMutation({
                                    type: 'status',
                                    booking,
                                    nextStatus: 'Rescheduled',
                                  })
                                }
                                className="inline-flex h-8 items-center rounded border border-[#E2E2E5] px-2.5 text-[11px] font-medium text-[#1D1D1F] hover:border-[#1D1D1F] whitespace-nowrap dark:border-[#27272A] dark:text-[#E4E4E7]"
                              >
                                Mark Rescheduled
                              </button>
                            )}
                            {booking.status !== 'Cancelled' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPendingMutation({
                                    type: 'status',
                                    booking,
                                    nextStatus: 'Cancelled',
                                  })
                                }
                                className="inline-flex h-8 items-center rounded border border-[#E2E2E5] px-2.5 text-[11px] font-medium text-[#B8141A] hover:border-[#E11B22] whitespace-nowrap dark:border-[#27272A] dark:text-[#FCA5A5]"
                              >
                                Cancel
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setPendingMutation({
                                  type: 'delete',
                                  booking,
                                })
                              }
                              aria-label={`Delete booking ${booking.bookingId}`}
                              className="inline-flex h-8 items-center gap-1 rounded border border-[#E2E2E5] px-2.5 text-[11px] font-medium text-[#6D6F71] hover:border-[#E11B22] hover:text-[#B8141A] whitespace-nowrap dark:border-[#27272A] dark:text-[#A1A1AA]"
                            >
                              <Trash2 className="h-3 w-3" />
                              Delete
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Explicit Confirmation Modal for Mutating or Deleting Google Sheets Data */}
      {pendingMutation && sheet && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-sheet-mutation-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <div className="w-full max-w-md rounded-lg border border-[#E2E2E5] bg-white p-6 shadow-xl dark:border-[#27272A] dark:bg-[#161619]">
            <div className="flex items-start justify-between gap-4">
              <h3
                id="confirm-sheet-mutation-title"
                className="font-display text-lg font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]"
              >
                {pendingMutation.type === 'delete'
                  ? 'Delete booking row from Google Sheets?'
                  : `Update booking status to ${pendingMutation.nextStatus}?`}
              </h3>
              <button
                type="button"
                onClick={() => setPendingMutation(null)}
                aria-label="Close confirmation dialog"
                className="text-[#6D6F71] hover:text-[#1D1D1F] dark:text-[#A1A1AA] dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
              {pendingMutation.type === 'delete' ? (
                <>
                  This will permanently remove row{' '}
                  <strong className="font-mono text-[#1D1D1F] dark:text-[#F4F4F5]">
                    #{pendingMutation.booking.rowNumber}
                  </strong>{' '}
                  for{' '}
                  <strong className="text-[#1D1D1F] dark:text-[#F4F4F5]">
                    {pendingMutation.booking.visitorName}
                  </strong>{' '}
                  ({pendingMutation.booking.sessionType} on {pendingMutation.booking.preferredDate})
                  from <strong className="text-[#1D1D1F] dark:text-[#F4F4F5]">{sheet.title}</strong>
                  . This action cannot be undone.
                </>
              ) : (
                <>
                  Update row{' '}
                  <strong className="font-mono text-[#1D1D1F] dark:text-[#F4F4F5]">
                    #{pendingMutation.booking.rowNumber}
                  </strong>{' '}
                  for{' '}
                  <strong className="text-[#1D1D1F] dark:text-[#F4F4F5]">
                    {pendingMutation.booking.visitorName}
                  </strong>{' '}
                  ({pendingMutation.booking.preferredDate} · {pendingMutation.booking.preferredTime})
                  in <strong className="text-[#1D1D1F] dark:text-[#F4F4F5]">{sheet.title}</strong>{' '}
                  to{' '}
                  <strong className="text-[#1D1D1F] dark:text-[#F4F4F5]">
                    {pendingMutation.nextStatus}
                  </strong>
                  ?
                </>
              )}
            </p>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingMutation(null)}
                disabled={isApplyingMutation}
                className="inline-flex h-10 items-center rounded-md border border-[#E2E2E5] px-4 text-xs font-medium text-[#1D1D1F] hover:border-[#1D1D1F] dark:border-[#27272A] dark:text-[#E4E4E7]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteConfirmedMutation}
                disabled={isApplyingMutation}
                className="inline-flex h-10 items-center rounded-md bg-[#E11B22] px-4 text-xs font-semibold text-white hover:bg-[#B8141A] disabled:opacity-60"
              >
                {isApplyingMutation
                  ? 'Updating Sheet...'
                  : pendingMutation.type === 'delete'
                    ? 'Delete Row'
                    : 'Confirm Update'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
