// ============================================
//  HELPERS — format & calc utils
// ============================================

export const fmt = (n) =>
  n === 0 ? "$0" : `$${Math.abs(n).toLocaleString("es-AR")}`

export const fmtSigned = (n) => {
  if (n === 0) return "$0"
  return (n < 0 ? "-" : "+") + `$${Math.abs(n).toLocaleString("es-AR")}`
}

export const calcSaldo = (client, mk) =>
  (client.data[mk]?.monto || 0) - (client.data[mk]?.cobro || 0)

export const totalMonto = (clients, mk) =>
  clients.reduce((s, c) => s + (c.data[mk]?.monto || 0), 0)

export const totalCobro = (clients, mk) =>
  clients.reduce((s, c) => s + (c.data[mk]?.cobro || 0), 0)

export const totalSaldo = (clients, mk) =>
  clients.reduce((s, c) => s + calcSaldo(c, mk), 0)

export const PRIORITY_COLORS = {
  alta:   "#ef4444",
  normal: "#f59e0b",
  baja:   "#4ade80",
}

// Sugiere una etiqueta corta tipo "ENE 27" a partir de "ENERO 2027" o "MAR" desde "MARZO"
export const suggestShortLabel = (label) => {
  const clean = (label || "").trim().toUpperCase()
  if (!clean) return ""
  const parts = clean.split(/\s+/)
  const first = parts[0].slice(0, 3)
  if (parts.length > 1) {
    const last = parts[parts.length - 1]
    const yearMatch = last.match(/^(?:20)?(\d{2})$/)
    if (yearMatch) return `${first} ${yearMatch[1]}`
    return `${first} ${last.slice(0, 3)}`
  }
  return first
}

// Genera una clave única para el objeto JSONB data (ej: "ene_27")
export const makeMonthKey = (label, existingKeys = []) => {
  const base = (label || "mes")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || "mes"
  if (!existingKeys.includes(base)) return base
  let i = 2
  while (existingKeys.includes(`${base}_${i}`)) i++
  return `${base}_${i}`
}
