import { DriveAuthError } from './googleDrive';

export type BookingStatus = 'Pending' | 'Confirmed' | 'Rescheduled' | 'Cancelled';

export interface SheetBooking {
  rowNumber: number; // 1-based row number in Google Sheet
  bookingId: string;
  submittedAt: string;
  visitorName: string;
  visitorEmail: string;
  affiliation: string;
  sessionType: string;
  preferredDate: string;
  preferredTime: string;
  status: BookingStatus;
  notes: string;
}

export interface NewBookingInput {
  visitorName: string;
  visitorEmail: string;
  affiliation: string;
  sessionType: string;
  preferredDate: string;
  preferredTime: string;
  notes: string;
}

export interface ConnectedSpreadsheet {
  spreadsheetId: string;
  title: string;
  sheetName: string;
  sheetId: number;
  url: string;
}

export const DEFAULT_BOOKING_SHEET_TITLE = 'UNAM 2027 — Mathew Abisai Bookings';

const BOOKING_HEADERS = [
  'Booking ID',
  'Submitted At',
  'Visitor Name',
  'Email',
  'Affiliation',
  'Session Type',
  'Preferred Date',
  'Preferred Time',
  'Status',
  'Notes',
];

function escapeSheetTitle(sheetTitle: string): string {
  return `'${sheetTitle.replace(/'/g, "''")}'`;
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match?.[1]) return match[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;
  return null;
}

function handleSheetsHttpError(status: number, fallbackMessage: string): never {
  if (status === 401 || status === 403) {
    throw new DriveAuthError(
      'Google Sheets permission expired or missing. Please sign in with Google again to authorize Sheets access.',
      status
    );
  }
  throw new Error(`${fallbackMessage} (${status}).`);
}

export async function findExistingBookingsSpreadsheet(
  accessToken: string
): Promise<string | null> {
  const escapedName = DEFAULT_BOOKING_SHEET_TITLE.replace(/'/g, "\\'");
  const params = new URLSearchParams({
    q: `mimeType = 'application/vnd.google-apps.spreadsheet' and name = '${escapedName}' and trashed = false`,
    fields: 'files(id,name,modifiedTime)',
    orderBy: 'modifiedTime desc',
    pageSize: '5',
  });

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (res.status === 401 || res.status === 403) {
    handleSheetsHttpError(res.status, 'Could not search Drive for bookings spreadsheet');
  }
  if (!res.ok) return null;
  const data = await res.json();
  if (Array.isArray(data.files) && data.files.length > 0 && data.files[0]?.id) {
    return String(data.files[0].id);
  }
  return null;
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<ConnectedSpreadsheet> {
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets(properties(sheetId,title))`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!res.ok) {
    handleSheetsHttpError(res.status, 'Could not open Google Spreadsheet');
  }

  const data = await res.json();
  const firstSheet = Array.isArray(data.sheets) && data.sheets[0]?.properties;
  if (!firstSheet?.title) {
    throw new Error('The selected Google Spreadsheet has no readable worksheet tab.');
  }

  return {
    spreadsheetId: String(data.spreadsheetId),
    title: String(data.properties?.title || DEFAULT_BOOKING_SHEET_TITLE),
    sheetName: String(firstSheet.title),
    sheetId: Number(firstSheet.sheetId ?? 0),
    url:
      String(data.spreadsheetUrl || '') ||
      `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
  };
}

export async function createBookingsSpreadsheet(
  accessToken: string
): Promise<ConnectedSpreadsheet> {
  const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: {
        title: DEFAULT_BOOKING_SHEET_TITLE,
      },
      sheets: [
        {
          properties: {
            title: 'Bookings 2027',
            gridProperties: {
              frozenRowCount: 1,
            },
          },
        },
      ],
    }),
  });

  if (!createRes.ok) {
    handleSheetsHttpError(createRes.status, 'Could not create Google Sheets bookings spreadsheet');
  }

  const created = await createRes.json();
  const spreadsheetId = String(created.spreadsheetId);
  const sheetProps = created.sheets?.[0]?.properties;
  const sheetName = String(sheetProps?.title || 'Bookings 2027');
  const sheetId = Number(sheetProps?.sheetId ?? 0);

  // Write structured header row
  const headerRange = encodeURIComponent(`${escapeSheetTitle(sheetName)}!A1:J1`);
  const headerRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${headerRange}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        values: [BOOKING_HEADERS],
      }),
    }
  );

  if (!headerRes.ok) {
    handleSheetsHttpError(headerRes.status, 'Could not initialize spreadsheet header row');
  }

  return {
    spreadsheetId,
    title: String(created.properties?.title || DEFAULT_BOOKING_SHEET_TITLE),
    sheetName,
    sheetId,
    url:
      String(created.spreadsheetUrl || '') ||
      `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
  };
}

export async function ensureHeaderRow(
  accessToken: string,
  sheet: ConnectedSpreadsheet
): Promise<void> {
  const checkRange = encodeURIComponent(`${escapeSheetTitle(sheet.sheetName)}!A1:J1`);
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      sheet.spreadsheetId
    )}/values/${checkRange}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    handleSheetsHttpError(res.status, 'Could not inspect spreadsheet headers');
  }
  const data = await res.json();
  const firstRow = Array.isArray(data.values) ? data.values[0] : null;
  if (!firstRow || firstRow.length === 0) {
    const putRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        sheet.spreadsheetId
      )}/values/${checkRange}?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: [BOOKING_HEADERS] }),
      }
    );
    if (!putRes.ok) {
      handleSheetsHttpError(putRes.status, 'Could not write spreadsheet headers');
    }
  }
}

export async function listSheetBookings(
  accessToken: string,
  sheet: ConnectedSpreadsheet
): Promise<SheetBooking[]> {
  const range = encodeURIComponent(`${escapeSheetTitle(sheet.sheetName)}!A2:J500`);
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      sheet.spreadsheetId
    )}/values/${range}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!res.ok) {
    handleSheetsHttpError(res.status, 'Could not load bookings from Google Sheets');
  }

  const data = await res.json();
  const rows: string[][] = Array.isArray(data.values) ? data.values : [];

  const bookings: SheetBooking[] = [];
  rows.forEach((row, idx) => {
    const hasContent = row.some((cell) => String(cell ?? '').trim().length > 0);
    if (!hasContent) return;

    const rawStatus = String(row[8] ?? 'Pending').trim();
    const status: BookingStatus =
      rawStatus === 'Confirmed' ||
      rawStatus === 'Rescheduled' ||
      rawStatus === 'Cancelled'
        ? rawStatus
        : 'Pending';

    bookings.push({
      rowNumber: idx + 2,
      bookingId: String(row[0] ?? `BK-${idx + 1}`),
      submittedAt: String(row[1] ?? ''),
      visitorName: String(row[2] ?? ''),
      visitorEmail: String(row[3] ?? ''),
      affiliation: String(row[4] ?? ''),
      sessionType: String(row[5] ?? 'Consultation'),
      preferredDate: String(row[6] ?? ''),
      preferredTime: String(row[7] ?? ''),
      status,
      notes: String(row[9] ?? ''),
    });
  });

  return bookings.reverse();
}

export async function appendSheetBooking(
  accessToken: string,
  sheet: ConnectedSpreadsheet,
  input: NewBookingInput
): Promise<SheetBooking> {
  await ensureHeaderRow(accessToken, sheet);

  const bookingId = `UNAM27-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const submittedAt = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const rowValues = [
    bookingId,
    submittedAt,
    input.visitorName.trim(),
    input.visitorEmail.trim(),
    input.affiliation.trim(),
    input.sessionType,
    input.preferredDate,
    input.preferredTime,
    'Pending',
    input.notes.trim(),
  ];

  const range = encodeURIComponent(`${escapeSheetTitle(sheet.sheetName)}!A:J`);
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      sheet.spreadsheetId
    )}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        values: [rowValues],
      }),
    }
  );

  if (!res.ok) {
    handleSheetsHttpError(res.status, 'Could not save booking to Google Sheets');
  }

  return {
    rowNumber: 0,
    bookingId,
    submittedAt,
    visitorName: input.visitorName.trim(),
    visitorEmail: input.visitorEmail.trim(),
    affiliation: input.affiliation.trim(),
    sessionType: input.sessionType,
    preferredDate: input.preferredDate,
    preferredTime: input.preferredTime,
    status: 'Pending',
    notes: input.notes.trim(),
  };
}

export async function updateSheetBookingStatus(
  accessToken: string,
  sheet: ConnectedSpreadsheet,
  rowNumber: number,
  status: BookingStatus
): Promise<void> {
  const range = encodeURIComponent(`${escapeSheetTitle(sheet.sheetName)}!I${rowNumber}`);
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      sheet.spreadsheetId
    )}/values/${range}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        values: [[status]],
      }),
    }
  );

  if (!res.ok) {
    handleSheetsHttpError(res.status, 'Could not update booking status in Google Sheets');
  }
}

export async function deleteSheetBookingRow(
  accessToken: string,
  sheet: ConnectedSpreadsheet,
  rowNumber: number
): Promise<void> {
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      sheet.spreadsheetId
    )}:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId: sheet.sheetId,
                dimension: 'ROWS',
                startIndex: rowNumber - 1,
                endIndex: rowNumber,
              },
            },
          },
        ],
      }),
    }
  );

  if (!res.ok) {
    handleSheetsHttpError(res.status, 'Could not delete booking row in Google Sheets');
  }
}
