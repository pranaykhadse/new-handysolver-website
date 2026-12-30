// Job applications from the careers page. HandyHyr is the only place they are stored: this route passes the form and
// the CV file on to HandyHyr's `ingest-application` function. (The static Hostinger build uses
// hostinger/api/applications.php instead, which also emails the hiring inbox.)
//   HANDYHYR_INGEST_URL, HANDYHYR_INGEST_SECRET   required
//   HANDYHYR_TENANT_SUBDOMAIN                     which HandyHyr workspace receives applications
//   HANDYHYR_DEMO_TENANT_SUBDOMAIN                optional: first names starting with "Test" go here instead

const MAX_CV_BYTES = 10 * 1024 * 1024;
const FIELDS = ["type", "fname", "lname", "email", "phone", "exp", "salary", "current_ctc", "hear", "location", "dob", "gender", "extra"];
const fail = (error: string, status: number) => Response.json({ ok: false, error }, { status });

export async function POST(request: Request) {
  const url = process.env.HANDYHYR_INGEST_URL;
  const secret = process.env.HANDYHYR_INGEST_SECRET;
  try {
    const form = await request.formData().catch(() => null);
    if (!form) return fail("That did not look right. Please try again.", 400);
    const text = (key: string) => {
      const value = form.get(key);
      return typeof value === "string" ? value.trim() : "";
    };
    if (!text("type") || !text("email").includes("@")) return fail("Please check your details and try again.", 400);
    const cv = form.get("attachment");
    if (!(cv instanceof File) || !/\.(pdf|docx?)$/i.test(cv.name) || cv.size === 0 || cv.size > MAX_CV_BYTES) {
      return fail("Please attach your CV (PDF, DOC or DOCX, up to 10 MB).", 400);
    }
    if (!url || !secret) throw new Error("HandyHyr is not configured");

    const demo = process.env.HANDYHYR_DEMO_TENANT_SUBDOMAIN ?? "";
    const isTest = !!demo && /^\s*test/i.test(text("fname"));
    const body = new FormData();
    for (const key of FIELDS) body.append(key, text(key));
    body.append("source", "handysolver.com");
    body.append("tenantSubdomain", isTest ? demo : process.env.HANDYHYR_TENANT_SUBDOMAIN ?? "");
    body.append("cv", cv, cv.name);

    const res = await fetch(url, { method: "POST", headers: { "x-ingest-secret": secret }, body, signal: AbortSignal.timeout(45000) });
    const reply = await res.json().catch(() => null);
    if (!res.ok || !reply?.ok) throw new Error(`HandyHyr returned ${res.status}`);
    return Response.json({ ok: true, duplicate: !!reply.duplicate });
  } catch (e) {
    console.error("Application not sent:", e instanceof Error ? e.message : String(e));
    return fail("We could not send that just now. Please try again in a few minutes.", 502);
  }
}
