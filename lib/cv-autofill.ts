// Reads the text of a CV (PDF) inside the visitor's browser and picks out the basics for the application form.
// The file is never sent anywhere for this: it is only uploaded when the application itself is submitted.
// Everything found is a suggestion. The form lets the applicant check and change every value.

export type CvDetails = {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  location?: string;
  dob?: { y: string; m: string; d: string };
};

// One line of text from the PDF, with the size of its letters (the name is usually the biggest text on top).
export type CvLine = { text: string; size: number };

// The worker file is a copy of node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs, kept in /public under a
// versioned name (the .js ending makes every web server send a script type). Update both together.
const PDFJS_VERSION = '4.10.38';
const WORKER_URL = `/pdf.worker-${PDFJS_VERSION}.min.js`;

const NOT_A_NAME = /\b(resume|r[ée]sum[ée]|curriculum|vitae|cv|profile|contact|email|e-mail|phone|mobile|objective|summary|experience|education|skills?|developer|engineer|designer|manager|intern|analyst|consultant|address|linkedin|github|declaration|personal|details|career|about|www|http|software|web|full|stack|frontend|backend|technical|professional|qualification|projects?|references?|tester|executive|specialist|administrator|architect|lead|senior|junior|fresher)\b/i;

const CITIES: [RegExp, string][] = [
  [/\bgurugram\b|\bgurgaon\b/i, 'Gurugram'], [/\bnew delhi\b/i, 'New Delhi'], [/\bdelhi\b/i, 'Delhi'], [/\bgreater noida\b/i, 'Greater Noida'],
  [/\bnoida\b/i, 'Noida'], [/\bghaziabad\b/i, 'Ghaziabad'], [/\bfaridabad\b/i, 'Faridabad'], [/\bnavi mumbai\b/i, 'Navi Mumbai'],
  [/\bmumbai\b/i, 'Mumbai'], [/\bthane\b/i, 'Thane'], [/\bpune\b/i, 'Pune'], [/\bbengaluru\b|\bbangalore\b/i, 'Bengaluru'],
  [/\bhyderabad\b/i, 'Hyderabad'], [/\bchennai\b/i, 'Chennai'], [/\bkolkata\b/i, 'Kolkata'], [/\bahmedabad\b/i, 'Ahmedabad'],
  [/\bjaipur\b/i, 'Jaipur'], [/\blucknow\b/i, 'Lucknow'], [/\bchandigarh\b/i, 'Chandigarh'], [/\bmohali\b/i, 'Mohali'],
  [/\bpanchkula\b/i, 'Panchkula'], [/\bindore\b/i, 'Indore'], [/\bbhopal\b/i, 'Bhopal'], [/\bnagpur\b/i, 'Nagpur'],
  [/\bsurat\b/i, 'Surat'], [/\bvadodara\b/i, 'Vadodara'], [/\bkochi\b|\bcochin\b/i, 'Kochi'], [/\bcoimbatore\b/i, 'Coimbatore'],
  [/\bvisakhapatnam\b/i, 'Visakhapatnam'], [/\bpatna\b/i, 'Patna'], [/\bnashik\b/i, 'Nashik'], [/\bdehradun\b/i, 'Dehradun'],
  [/\bkanpur\b/i, 'Kanpur'], [/\bagra\b/i, 'Agra'], [/\bmeerut\b/i, 'Meerut'], [/\bludhiana\b/i, 'Ludhiana'],
  [/\bjodhpur\b/i, 'Jodhpur'], [/\budaipur\b/i, 'Udaipur'], [/\braipur\b/i, 'Raipur'], [/\branchi\b/i, 'Ranchi'],
  [/\bbhubaneswar\b/i, 'Bhubaneswar'], [/\bthiruvananthapuram\b|\btrivandrum\b/i, 'Thiruvananthapuram'], [/\bmysuru\b|\bmysore\b/i, 'Mysuru'],
];

const MONTH_NAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const pad = (n: number) => String(n).padStart(2, '0');

function titleCase(text: string): string {
  return text.toLowerCase().replace(/(^|[\s.'-])([a-z])/g, (_m, sep: string, ch: string) => sep + ch.toUpperCase());
}

function findName(lines: CvLine[]): { first: string; last: string } | null {
  const candidates = lines.slice(0, 12).filter(line => {
    const text = line.text.trim();
    if (text.length < 3 || text.length > 40) return false;
    if (!/^[A-Za-z][A-Za-z.'\- ]+$/.test(text) || NOT_A_NAME.test(text)) return false;
    const words = text.split(/\s+/).filter(Boolean);
    return words.length >= 2 && words.length <= 4 && words.every(word => word.replace(/[.'-]/g, '').length >= 1);
  });
  if (candidates.length === 0) return null;
  // The name is normally the biggest text near the top; on a tie, the first one wins.
  const best = candidates.reduce((a, b) => (b.size > a.size + 0.5 ? b : a));
  const words = titleCase(best.text.trim().replace(/\s+/g, ' ')).split(' ');
  return { first: words.slice(0, -1).join(' '), last: words[words.length - 1] };
}

function findDob(text: string): { y: string; m: string; d: string } | null {
  const label = /(date\s*of\s*birth|d\.?\s*o\.?\s*b\.?|born(?:\s*on)?)\s*[:\-–]?\s*/i.exec(text);
  if (!label) return null;
  const window = text.slice(label.index + label[0].length, label.index + label[0].length + 40);
  const thisYear = new Date().getFullYear();
  const make = (d: number, m: number, y: number) => {
    if (m < 1 || m > 12 || d < 1 || d > 31 || y > thisYear - 18 || y < thisYear - 80) return null;
    if (d > new Date(y, m, 0).getDate()) return null;
    return { y: String(y), m: pad(m), d: pad(d) };
  };
  // 14/05/1998, 14-05-1998, 14.05.1998 (day first, the usual way in India)
  let hit = /^(\d{1,2})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{4})/.exec(window);
  if (hit) return make(Number(hit[1]), Number(hit[2]), Number(hit[3]));
  // 14 May 1998, 14th May, 1998
  hit = /^(\d{1,2})(?:st|nd|rd|th)?\s*[\s\-]\s*([A-Za-z]{3,9})\.?,?\s*[\s\-]?\s*(\d{4})/.exec(window);
  if (hit) return make(Number(hit[1]), MONTH_NAMES.indexOf(hit[2].slice(0, 3).toLowerCase()) + 1, Number(hit[3]));
  // May 14, 1998
  hit = /^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s*(\d{4})/.exec(window);
  if (hit) return make(Number(hit[2]), MONTH_NAMES.indexOf(hit[1].slice(0, 3).toLowerCase()) + 1, Number(hit[3]));
  return null;
}

// Pure text rules, kept apart from the PDF reading so they can be tested on their own.
export function parseCvLines(pages: CvLine[][]): CvDetails {
  const details: CvDetails = {};
  const first = pages[0] ?? [];
  const allText = pages.map(page => page.map(line => line.text).join('\n')).join('\n');

  const email = /[A-Za-z0-9._%+\-]+@[A-Za-z0-9\-]+(?:\.[A-Za-z0-9\-]+)*\.[A-Za-z]{2,}/.exec(allText);
  if (email) details.email = email[0].toLowerCase();

  // Indian mobile numbers: 10 digits starting with 6-9, with or without +91 / 0 and with spaces or dashes inside.
  const phoneRule = /(?<!\d)(?:\+?\s*91[\s\-.]*)?(?:0[\s\-.]*)?([6-9](?:[\s\-.]?\d){9})(?!\d)/g;
  for (const hit of allText.matchAll(phoneRule)) {
    const digits = hit[1].replace(/\D/g, '');
    if (digits.length === 10) { details.phone = digits; break; }
  }

  const name = findName(first);
  if (name) { details.firstName = name.first; details.lastName = name.last; }

  const dob = findDob(allText);
  if (dob) details.dob = dob;

  // The city is looked for only in the top of the first page (the contact header), so an old employer's city lower down does not count.
  const header = first.slice(0, 12).map(line => line.text).join('\n');
  for (const [rule, city] of CITIES) {
    if (rule.test(header)) { details.location = city; break; }
  }
  return details;
}

type TextItem = { str: string; width: number; height: number; transform: number[] };

// Groups the loose pieces of text on a page back into lines, top to bottom.
function toLines(items: TextItem[]): CvLine[] {
  const rows = new Map<number, TextItem[]>();
  for (const item of items) {
    if (!item.str || !item.transform) continue;
    const key = Math.round(item.transform[5] / 3);
    const row = rows.get(key) ?? rows.get(key - 1) ?? rows.get(key + 1);
    if (row) row.push(item); else rows.set(key, [item]);
  }
  return [...rows.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([, row]) => {
      row.sort((a, b) => a.transform[4] - b.transform[4]);
      let text = '';
      let end = -Infinity;
      for (const item of row) {
        const x = item.transform[4];
        const size = item.height || Math.abs(item.transform[3]) || 10;
        if (text && x - end > size * 0.15 && !text.endsWith(' ') && !item.str.startsWith(' ')) text += ' ';
        text += item.str;
        end = x + item.width;
      }
      const size = Math.max(...row.map(item => item.height || Math.abs(item.transform[3]) || 0));
      return { text: text.replace(/\s+/g, ' ').trim(), size };
    })
    .filter(line => line.text !== '');
}

// Returns what could be read from the CV, or null when the file is not a readable PDF (a scan with no text, a damaged file, etc.).
export async function extractCvDetails(file: File): Promise<CvDetails | null> {
  if (!/\.pdf$/i.test(file.name) || file.size === 0 || file.size > 10 * 1024 * 1024) return null;
  try {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = WORKER_URL;
    const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false });
    const run = (async () => {
      const doc = await task.promise;
      const pages: CvLine[][] = [];
      for (let n = 1; n <= Math.min(doc.numPages, 2); n++) {
        const content = await (await doc.getPage(n)).getTextContent();
        pages.push(toLines(content.items as unknown as TextItem[]));
      }
      await doc.destroy();
      return pages;
    })();
    const pages = await Promise.race([run, new Promise<never>((_resolve, reject) => setTimeout(() => reject(new Error('timeout')), 12000))]);
    if (pages.every(page => page.length === 0)) return null; // a scanned CV: pictures only, no text to read
    return parseCvLines(pages);
  } catch {
    return null;
  }
}
