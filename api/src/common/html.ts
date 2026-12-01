const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

export const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => ENTITIES[c])

const STYLE = `body{margin:0;background:#f6f7f2;color:#153223;font-family:Arial,Helvetica,sans-serif;line-height:1.55}
main{max-width:440px;margin:48px auto;padding:32px;background:#fff;border-radius:20px}
h1{font-size:24px;margin:0 0 12px}
label{display:block;font-weight:bold;margin:16px 0 6px}
input{box-sizing:border-box;width:100%;padding:12px;border:1px solid #c9d2c5;border-radius:12px;font-size:16px}
button,.button{display:inline-block;margin-top:20px;padding:13px 24px;border:0;border-radius:999px;background:#153223;color:#fff;font-size:16px;font-weight:bold;text-decoration:none;cursor:pointer}
.error{color:#a3211b;font-weight:bold}`

/** Página simples para os links abertos a partir do e-mail. `body` já deve vir escapado. */
export function htmlPage(title: string, body: string) {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(title)}</title><style>${STYLE}</style></head><body><main><h1>${escapeHtml(title)}</h1>${body}</main></body></html>`
}

/** Corpo HTML dos e-mails: parágrafos + um botão. Escapa tudo. */
export function emailHtml(paragraphs: string[], button?: { label: string; url: string }) {
  const text = paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('')
  const action = button
    ? `<p><a href="${escapeHtml(button.url)}" style="display:inline-block;padding:13px 24px;border-radius:999px;background:#153223;color:#fff;font-weight:bold;text-decoration:none">${escapeHtml(button.label)}</a></p>`
    : ''
  return `<div style="font-family:Arial,Helvetica,sans-serif;color:#153223;line-height:1.55;max-width:520px">${text}${action}<p style="color:#66756b;font-size:13px">Nutri Lorena Mendes</p></div>`
}
