import { useState, useEffect } from "react"
import Swal from "sweetalert2"
import { toast } from "react-toastify"
import { suggestShortLabel } from "../data/helpers"

export default function MonthManagerModal({
  isOpen,
  initialMode = "create", // "create" | "manage"
  meses,
  selectedMonthKey,
  mesesTableReady,
  onClose,
  onAddMonth,
  onUpdateMonth,
  onToggleHidden,
  onDeleteMonth,
  onSelectMonthKey,
}) {
  const [mode, setMode] = useState(initialMode)
  const [createType, setCreateType] = useState("empty") // "empty" | "clone"
  const [sourceKey, setSourceKey] = useState(selectedMonthKey || meses[meses.length - 1]?.key || "")
  const [label, setLabel] = useState("")
  const [shortLabel, setShortLabel] = useState("")
  const [shortEdited, setShortEdited] = useState(false)
  const [saving, setSaving] = useState(false)

  // Inline edit state in "manage" mode
  const [editingId, setEditingId] = useState(null)
  const [editLabel, setEditLabel] = useState("")
  const [editShort, setEditShort] = useState("")

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode)
      setCreateType("empty")
      setSourceKey(selectedMonthKey || meses[meses.length - 1]?.key || "")
      setLabel("")
      setShortLabel("")
      setShortEdited(false)
      setEditingId(null)
    }
  }, [isOpen, initialMode, selectedMonthKey, meses])

  if (!isOpen) return null

  const handleLabelChange = (val) => {
    setLabel(val)
    if (!shortEdited) {
      setShortLabel(suggestShortLabel(val))
    }
  }

  const handleSwitchToClone = (srcKey) => {
    const keyToUse = srcKey || sourceKey || meses[meses.length - 1]?.key || ""
    setCreateType("clone")
    setSourceKey(keyToUse)
    const src = meses.find(m => m.key === keyToUse)
    if (src) {
      const nextLabel = `${src.label} COPIA`
      setLabel(nextLabel)
      setShortLabel(suggestShortLabel(nextLabel))
      setShortEdited(false)
    }
  }

  const handleCreateSubmit = async (e) => {
    e.preventDefault()
    if (!mesesTableReady) {
      toast.error("Primero ejecutá supabase_meses_migration.sql en Supabase")
      return
    }
    const cleanLabel = label.trim().toUpperCase()
    if (!cleanLabel) {
      toast.warn("Escribí un nombre para el mes")
      return
    }
    setSaving(true)
    const res = await onAddMonth({
      label: cleanLabel,
      short_label: shortLabel.trim().toUpperCase() || suggestShortLabel(cleanLabel),
      cloneFromKey: createType === "clone" ? sourceKey : null,
    })
    setSaving(false)
    if (res?.ok) {
      toast.success(createType === "clone" ? `Mes "${cleanLabel}" clonado` : `Mes "${cleanLabel}" creado`)
      if (res.key) onSelectMonthKey(res.key)
      onClose()
    } else {
      toast.error(`Error al crear mes: ${res?.error || "desconocido"}`)
    }
  }

  const startEdit = (m) => {
    setEditingId(m.id)
    setEditLabel(m.label)
    setEditShort(m.short_label)
  }

  const saveEdit = async (m) => {
    const cleanL = editLabel.trim().toUpperCase()
    const cleanS = editShort.trim().toUpperCase() || suggestShortLabel(cleanL)
    if (!cleanL) return
    const res = await onUpdateMonth(m.id, { label: cleanL, short_label: cleanS })
    if (res?.ok) {
      setEditingId(null)
      toast.success("Mes actualizado")
    } else {
      toast.error(`Error: ${res?.error || "no se pudo actualizar"}`)
    }
  }

  const handleDelete = async (m) => {
    const confirm = await Swal.fire({
      title: `¿Eliminar "${m.label}"?`,
      text: "Se borrarán los montos y cobros cargados únicamente en este mes.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Sí, eliminar",
      cancelButtonText: "Cancelar",
      background: "#0f172a",
      color: "#e2e8f0",
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#475569",
    })
    if (!confirm.isConfirmed) return
    const res = await onDeleteMonth(m)
    if (res?.ok) {
      toast.info(`Mes "${m.label}" eliminado`)
    } else {
      toast.error(`Error al eliminar: ${res?.error || "desconocido"}`)
    }
  }

  const handleHidePrevious = async () => {
    const idx = meses.findIndex(m => m.key === selectedMonthKey)
    if (idx <= 0) {
      toast.info("No hay meses anteriores al seleccionado")
      return
    }
    const toHide = meses.slice(0, idx).filter(m => !m.hidden)
    if (toHide.length === 0) {
      toast.info("Los meses anteriores ya están ocultos")
      return
    }
    await Promise.all(toHide.map(m => onUpdateMonth(m.id, { hidden: true })))
    toast.success(`Se ocultaron ${toHide.length} mes(es) anteriores`)
  }

  const hiddenCount = meses.filter(m => m.hidden).length

  return (
    <div className="month-modal-overlay" onClick={onClose}>
      <div className="month-modal" onClick={e => e.stopPropagation()}>
        <div className="month-modal__header">
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              className={`tab-btn ${mode === "create" ? "tab-btn--active" : ""}`}
              onClick={() => setMode("create")}
            >
              + Nuevo / Clonar Mes
            </button>
            <button
              type="button"
              className={`tab-btn ${mode === "manage" ? "tab-btn--active" : ""}`}
              onClick={() => setMode("manage")}
            >
              ⚙ Gestionar Meses {hiddenCount > 0 ? `(${hiddenCount} ocultos)` : ""}
            </button>
          </div>
          <button type="button" className="month-modal__close" onClick={onClose} title="Cerrar">
            ✕
          </button>
        </div>

        {!mesesTableReady && (
          <div className="month-modal__warn">
            ⚠ La tabla <code>meses</code> todavía no existe en Supabase. Ejecutá el archivo{" "}
            <code>supabase_meses_migration.sql</code> en el SQL Editor de Supabase para guardar meses nuevos y ocultos.
          </div>
        )}

        {mode === "create" && (
          <form onSubmit={handleCreateSubmit} className="month-modal__body">
            <div className="month-modal__type-row">
              <button
                type="button"
                className={`month-type-btn ${createType === "empty" ? "month-type-btn--active" : ""}`}
                onClick={() => {
                  setCreateType("empty")
                  setLabel("")
                  setShortLabel("")
                  setShortEdited(false)
                }}
              >
                📄 Mes Vacío
                <span>Estructura limpia sin clientes ni proyectos</span>
              </button>
              <button
                type="button"
                className={`month-type-btn ${createType === "clone" ? "month-type-btn--active" : ""}`}
                onClick={() => handleSwitchToClone(sourceKey)}
              >
                📋 Clonar Mes
                <span>Copia clientes y proyectos con monto (cobro $0)</span>
              </button>
            </div>

            {createType === "clone" && (
              <div className="month-modal__field">
                <label>Mes origen a clonar</label>
                <select
                  value={sourceKey}
                  onChange={e => handleSwitchToClone(e.target.value)}
                  className="month-modal__input"
                >
                  {meses.map(m => (
                    <option key={m.key} value={m.key}>
                      {m.label} ({m.short_label}){m.hidden ? " [Oculto]" : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="month-modal__grid2">
              <div className="month-modal__field">
                <label>Nombre del mes</label>
                <input
                  type="text"
                  className="month-modal__input"
                  placeholder="Ej: ENERO 2027"
                  value={label}
                  onChange={e => handleLabelChange(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="month-modal__field">
                <label>Etiqueta corta (barra)</label>
                <input
                  type="text"
                  className="month-modal__input"
                  placeholder="Ej: ENE 27"
                  maxLength={12}
                  value={shortLabel}
                  onChange={e => {
                    setShortEdited(true)
                    setShortLabel(e.target.value)
                  }}
                />
              </div>
            </div>

            <div className="month-modal__actions">
              <button type="button" className="month-modal__btn-cancel" onClick={onClose}>
                Cancelar
              </button>
              <button type="submit" className="month-modal__btn-primary" disabled={saving}>
                {saving ? "Guardando..." : createType === "clone" ? "Clonar Mes" : "Crear Mes"}
              </button>
            </div>
          </form>
        )}

        {mode === "manage" && (
          <div className="month-modal__body">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                Ocultá meses anteriores, renombralos o clonalos individualmente.
              </span>
              {selectedMonthKey && (
                <button
                  type="button"
                  className="month-modal__btn-secondary"
                  onClick={handleHidePrevious}
                  title="Oculta todos los meses anteriores al mes seleccionado actualmente"
                >
                  👁 Ocultar anteriores al actual
                </button>
              )}
            </div>

            <div className="month-manage-list">
              {meses.map(m => (
                <div key={m.id} className={`month-manage-row ${m.hidden ? "month-manage-row--hidden" : ""}`}>
                  {editingId === m.id ? (
                    <div className="month-manage-edit">
                      <input
                        className="month-modal__input"
                        value={editLabel}
                        onChange={e => setEditLabel(e.target.value)}
                        placeholder="Nombre"
                        style={{ flex: 2 }}
                      />
                      <input
                        className="month-modal__input"
                        value={editShort}
                        onChange={e => setEditShort(e.target.value)}
                        placeholder="Corto"
                        maxLength={12}
                        style={{ flex: 1 }}
                      />
                      <button type="button" className="month-icon-btn month-icon-btn--ok" onClick={() => saveEdit(m)}>
                        ✓
                      </button>
                      <button type="button" className="month-icon-btn" onClick={() => setEditingId(null)}>
                        ✕
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="month-manage-info">
                        <span className="month-manage-short">{m.short_label}</span>
                        <span className="month-manage-label">{m.label}</span>
                        {m.hidden && <span className="month-manage-badge">Oculto</span>}
                      </div>
                      <div className="month-manage-actions">
                        <button
                          type="button"
                          className="month-icon-btn"
                          title={m.hidden ? "Mostrar mes" : "Ocultar mes"}
                          onClick={() => onToggleHidden(m.id, m.hidden)}
                        >
                          {m.hidden ? "👁 Mostrar" : "🙈 Ocultar"}
                        </button>
                        <button
                          type="button"
                          className="month-icon-btn"
                          title="Renombrar"
                          onClick={() => startEdit(m)}
                        >
                          ✎
                        </button>
                        <button
                          type="button"
                          className="month-icon-btn"
                          title="Clonar este mes"
                          onClick={() => {
                            setMode("create")
                            handleSwitchToClone(m.key)
                          }}
                        >
                          📋
                        </button>
                        <button
                          type="button"
                          className="month-icon-btn month-icon-btn--danger"
                          title="Eliminar mes"
                          onClick={() => handleDelete(m)}
                        >
                          🗑
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
