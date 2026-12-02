// Leads into HubSpot (account 44894585, Gabriel 2026-12-02: "lock hubspot for mangabeira.net").
// HubSpot's public form-submission API needs no key: each submission creates or updates the
// contact by email, and the form itself sets the lifecycle stage (Free report form: Lead,
// Pro Roast purchase form: Customer). The fields are contact properties made for this:
// mangabeira_lead_product, web3_roast_page_url, web3_roast_score, web3_roast_report_link,
// web3_roast_stage. A HubSpot failure never blocks the visitor: it is logged and dropped.
export const HUBSPOT_PORTAL = "44894585";
export const HUBSPOT_FORMS = {
  freeReport: "f61c7ab2-41bb-479e-96cd-97da0b9e5a1b", // "Web3 ROAST - Free report"
  proRoast: "01eefd07-2332-4248-8daf-aa8d371b5be8", // "Web3 ROAST - Pro Roast purchase"
} as const;

// Demo report rows and test addresses never become contacts.
export const isTestEmail = (email: string) => /@example\.(invalid|com|org|net)$/i.test(email.trim());

export async function submitHubspotForm(opts: {
  form: keyof typeof HUBSPOT_FORMS;
  email: string;
  fields: Record<string, string | number | null | undefined>;
  pageUri?: string;
  pageName?: string;
}): Promise<{ ok: boolean; skipped?: string; error?: string }> {
  const email = opts.email.trim();
  if (!email || isTestEmail(email)) return { ok: true, skipped: "test email" };
  const fields = [{ objectTypeId: "0-1", name: "email", value: email }];
  for (const [name, value] of Object.entries(opts.fields)) {
    if (value === null || value === undefined || value === "") continue;
    fields.push({ objectTypeId: "0-1", name, value: String(value).slice(0, 1000) });
  }
  const context: Record<string, string> = {};
  if (opts.pageUri) context.pageUri = opts.pageUri;
  if (opts.pageName) context.pageName = opts.pageName;
  try {
    const res = await fetch(
      `https://api.hsforms.com/submissions/v3/integration/submit/${HUBSPOT_PORTAL}/${HUBSPOT_FORMS[opts.form]}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submittedAt: Date.now(), fields, context }),
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!res.ok) {
      const detail = `${res.status} ${(await res.text()).slice(0, 300)}`;
      console.error(`HubSpot ${opts.form} submission rejected (non-fatal):`, detail);
      return { ok: false, error: detail };
    }
    return { ok: true };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error(`HubSpot ${opts.form} submission failed (non-fatal):`, detail);
    return { ok: false, error: detail };
  }
}
