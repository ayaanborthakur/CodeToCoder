/**
 * Link to the Code2Coder feedback Google Form.
 *
 * The form is made by scripts/create-feedback-form.gs (run it once in
 * Google Apps Script). Paste the share link it logs here. While it is empty,
 * every feedback button stays hidden. VITE_FEEDBACK_FORM_URL in
 * public/env-config.js or .env overrides it.
 */
const FEEDBACK_FORM_URL_DEFAULT = 'https://docs.google.com/forms/d/e/1FAIpQLSep7FSA-6LavcITOXeW_rrmTjB14PtW6Ty8yrgbd-1YewKypw/viewform';

const env = (window as unknown as { env?: Record<string, string | undefined> }).env ?? import.meta.env;

export const FEEDBACK_FORM_URL: string = env.VITE_FEEDBACK_FORM_URL || FEEDBACK_FORM_URL_DEFAULT;
