// ============================================================
//  useSupabaseSync.js
//  Hook central: carga datos, escucha cambios en tiempo real
//  y expone funciones CRUD para las 4 tablas.
// ============================================================
import { useState, useEffect, useCallback } from 'react'
import { supabase } from './supabaseClient'
import { DEFAULT_MESES } from '../data/initialData'
import { makeMonthKey, suggestShortLabel } from '../data/helpers'

// ── helpers internos ────────────────────────────────────────
const rowToClient = (row) => ({ id: row.id, name: row.name, data: row.data })
const rowToEvento = (row) => ({
  id:     row.id,
  title:  row.title,
  client: row.client,
  date:   row.date,
  amount: row.amount,
})
const rowToTodo = (row) => ({
  id:           row.id,
  text:         row.text,
  done:         row.done,
  priority:     row.priority,
  created:      row.created,
  day_of_week:  row.day_of_week ?? 1,
})
const rowToMes = (row) => ({
  id:          row.id,
  key:         row.key,
  label:       row.label,
  short_label: row.short_label,
  hidden:      Boolean(row.hidden),
  sort_order:  row.sort_order ?? 0,
})
const sortMeses = (list) =>
  [...list].sort((a, b) => (a.sort_order - b.sort_order) || (a.id - b.id))

// ============================================================
export function useSupabaseSync() {
  const [clientes,        setClientes]        = useState([])
  const [proyectos,       setProyectos]       = useState([])
  const [events,          setEvents]          = useState([])
  const [todos,           setTodos]           = useState([])
  const [meses,           setMeses]           = useState(DEFAULT_MESES)
  const [mesesTableReady, setMesesTableReady] = useState(true)
  const [loading,         setLoading]         = useState(true)
  const [error,           setError]           = useState(null)

  // ── Carga inicial ──────────────────────────────────────────
  const fetchAll = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [c, p, e, t, m] = await Promise.all([
        supabase.from('clientes').select('*').order('id'),
        supabase.from('proyectos').select('*').order('id'),
        supabase.from('eventos').select('*').order('date'),
        supabase.from('todos').select('*').order('id'),
        supabase.from('meses').select('*').order('sort_order').order('id'),
      ])
      if (c.error) throw c.error
      if (p.error) throw p.error
      if (e.error) throw e.error
      if (t.error) throw t.error

      setClientes(c.data.map(rowToClient))
      setProyectos(p.data.map(rowToClient))
      setEvents(e.data.map(rowToEvento))
      setTodos(t.data.map(rowToTodo))

      if (m.error) {
        // Si la tabla meses aún no fue creada en Supabase, usar los 10 meses por defecto
        console.warn('Tabla meses no disponible aún, usando fallback local:', m.error.message)
        setMeses(DEFAULT_MESES)
        setMesesTableReady(false)
      } else if (m.data.length === 0) {
        const seedRows = DEFAULT_MESES.map(({ key, label, short_label, hidden, sort_order }) => ({
          key, label, short_label, hidden, sort_order,
        }))
        const seeded = await supabase.from('meses').insert(seedRows).select('*')
        if (!seeded.error && seeded.data) {
          setMeses(sortMeses(seeded.data.map(rowToMes)))
        } else {
          setMeses(DEFAULT_MESES)
        }
        setMesesTableReady(true)
      } else {
        setMeses(sortMeses(m.data.map(rowToMes)))
        setMesesTableReady(true)
      }
    } catch (err) {
      console.error('Supabase fetch error:', err)
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  // ── Suscripciones realtime ─────────────────────────────────
  useEffect(() => {
    fetchAll()

    // ---- CLIENTES ----
    const chanClientes = supabase
      .channel('clientes-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'clientes' }, payload => {
        if (payload.eventType === 'INSERT') {
          setClientes(prev => [...prev, rowToClient(payload.new)])
        } else if (payload.eventType === 'UPDATE') {
          setClientes(prev => prev.map(c => c.id === payload.new.id ? rowToClient(payload.new) : c))
        } else if (payload.eventType === 'DELETE') {
          setClientes(prev => prev.filter(c => c.id !== payload.old.id))
        }
      })
      .subscribe()

    // ---- PROYECTOS ----
    const chanProyectos = supabase
      .channel('proyectos-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'proyectos' }, payload => {
        if (payload.eventType === 'INSERT') {
          setProyectos(prev => [...prev, rowToClient(payload.new)])
        } else if (payload.eventType === 'UPDATE') {
          setProyectos(prev => prev.map(c => c.id === payload.new.id ? rowToClient(payload.new) : c))
        } else if (payload.eventType === 'DELETE') {
          setProyectos(prev => prev.filter(c => c.id !== payload.old.id))
        }
      })
      .subscribe()

    // ---- EVENTOS ----
    const chanEventos = supabase
      .channel('eventos-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'eventos' }, payload => {
        if (payload.eventType === 'INSERT') {
          setEvents(prev => [...prev, rowToEvento(payload.new)])
        } else if (payload.eventType === 'UPDATE') {
          setEvents(prev => prev.map(e => e.id === payload.new.id ? rowToEvento(payload.new) : e))
        } else if (payload.eventType === 'DELETE') {
          setEvents(prev => prev.filter(e => e.id !== payload.old.id))
        }
      })
      .subscribe()

    // ---- TODOS ----
    const chanTodos = supabase
      .channel('todos-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'todos' }, payload => {
        if (payload.eventType === 'INSERT') {
          setTodos(prev => [...prev, rowToTodo(payload.new)])
        } else if (payload.eventType === 'UPDATE') {
          setTodos(prev => prev.map(t => t.id === payload.new.id ? rowToTodo(payload.new) : t))
        } else if (payload.eventType === 'DELETE') {
          setTodos(prev => prev.filter(t => t.id !== payload.old.id))
        }
      })
      .subscribe()

    // ---- MESES ----
    const chanMeses = supabase
      .channel('meses-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'meses' }, payload => {
        if (payload.eventType === 'INSERT') {
          setMeses(prev => sortMeses([...prev.filter(m => m.id !== payload.new.id), rowToMes(payload.new)]))
        } else if (payload.eventType === 'UPDATE') {
          setMeses(prev => sortMeses(prev.map(m => m.id === payload.new.id ? rowToMes(payload.new) : m)))
        } else if (payload.eventType === 'DELETE') {
          setMeses(prev => prev.filter(m => m.id !== payload.old.id))
        }
      })
      .subscribe()

    return () => {
      supabase.removeChannel(chanClientes)
      supabase.removeChannel(chanProyectos)
      supabase.removeChannel(chanEventos)
      supabase.removeChannel(chanTodos)
      supabase.removeChannel(chanMeses)
    }
  }, [fetchAll])

  // ──────────────────────────────────────────────────────────
  //  CRUD — CLIENTES
  // ──────────────────────────────────────────────────────────
  // scope: "this" → solo el mes activo | "forward" → mes activo + todos los siguientes
  // forwardKeys: array de claves de meses desde el activo en adelante (sin meses pasados)
  const addCliente = async (name, monthKey, scope = 'this', forwardKeys = [monthKey]) => {
    const keysToActivate = scope === 'forward' ? forwardKeys : [monthKey]
    const data = Object.fromEntries(keysToActivate.map(k => [k, { monto: 0, cobro: 0 }]))
    const { error } = await supabase
      .from('clientes')
      .insert({ name, data })
    if (error) console.error('addCliente:', error)
  }

  const updateCliente = async (id, newData) => {
    const { error } = await supabase
      .from('clientes')
      .update({ data: newData })
      .eq('id', id)
    if (error) console.error('updateCliente:', error)
  }

  // Soft-delete por mes. scope: "this" → solo mes activo | "forward" → mes activo + meses siguientes
  const deleteCliente = async (id, monthKey, scope = 'this', forwardKeys = [monthKey]) => {
    const client = clientes.find(c => c.id === id)
    if (!client) return
    const keysToDelete = scope === 'forward' ? forwardKeys : [monthKey]
    const newData = { ...client.data }
    keysToDelete.forEach(k => { newData[k] = null })
    const allNull = Object.values(newData).every(v => v === null || v === undefined)
    if (allNull) {
      const { error } = await supabase.from('clientes').delete().eq('id', id)
      if (error) console.error('deleteCliente (full):', error)
    } else {
      const { error } = await supabase.from('clientes').update({ data: newData }).eq('id', id)
      if (error) console.error('deleteCliente (month):', error)
    }
  }

  // ──────────────────────────────────────────────────────────
  //  CRUD — PROYECTOS
  // ──────────────────────────────────────────────────────────
  const addProyecto = async (name, monthKey, scope = 'this', forwardKeys = [monthKey]) => {
    const keysToActivate = scope === 'forward' ? forwardKeys : [monthKey]
    const data = Object.fromEntries(keysToActivate.map(k => [k, { monto: 0, cobro: 0 }]))
    const { error } = await supabase
      .from('proyectos')
      .insert({ name, data })
    if (error) console.error('addProyecto:', error)
  }

  const updateProyecto = async (id, newData) => {
    const { error } = await supabase
      .from('proyectos')
      .update({ data: newData })
      .eq('id', id)
    if (error) console.error('updateProyecto:', error)
  }

  // Soft-delete por mes. scope: "this" → solo mes activo | "forward" → mes activo + meses siguientes
  const deleteProyecto = async (id, monthKey, scope = 'this', forwardKeys = [monthKey]) => {
    const proyecto = proyectos.find(p => p.id === id)
    if (!proyecto) return
    const keysToDelete = scope === 'forward' ? forwardKeys : [monthKey]
    const newData = { ...proyecto.data }
    keysToDelete.forEach(k => { newData[k] = null })
    const allNull = Object.values(newData).every(v => v === null || v === undefined)
    if (allNull) {
      const { error } = await supabase.from('proyectos').delete().eq('id', id)
      if (error) console.error('deleteProyecto (full):', error)
    } else {
      const { error } = await supabase.from('proyectos').update({ data: newData }).eq('id', id)
      if (error) console.error('deleteProyecto (month):', error)
    }
  }

  // ──────────────────────────────────────────────────────────
  //  CRUD — EVENTOS
  // ──────────────────────────────────────────────────────────
  const addEvento = async ({ title, client, date, amount }) => {
    const { error } = await supabase
      .from('eventos')
      .insert({ title, client, date, amount })
    if (error) console.error('addEvento:', error)
  }

  const deleteEvento = async (id) => {
    const { error } = await supabase.from('eventos').delete().eq('id', id)
    if (error) console.error('deleteEvento:', error)
  }

  const updateEvento = async (id, fields) => {
    const { error } = await supabase.from('eventos').update(fields).eq('id', id)
    if (error) console.error('updateEvento:', error)
  }

  // ──────────────────────────────────────────────────────────
  //  CRUD — TODOS
  // ──────────────────────────────────────────────────────────
  const addTodo = async ({ text, priority, day_of_week = 1 }) => {
    const created = new Date().toLocaleDateString('es-AR')
    const { error } = await supabase
      .from('todos')
      .insert({ text, done: false, priority, day_of_week, created })
    if (error) console.error('addTodo:', error)
  }

  const toggleTodo = async (id, currentDone) => {
    const { error } = await supabase
      .from('todos')
      .update({ done: !currentDone })
      .eq('id', id)
    if (error) console.error('toggleTodo:', error)
  }

  const deleteTodo = async (id) => {
    const { error } = await supabase.from('todos').delete().eq('id', id)
    if (error) console.error('deleteTodo:', error)
  }

  const updateTodo = async (id, { text, priority, day_of_week }) => {
    const updates = { text, priority, ...(day_of_week !== undefined && { day_of_week }) }
    const { error } = await supabase.from('todos').update(updates).eq('id', id)
    if (error) console.error('updateTodo:', error)
  }

  // ──────────────────────────────────────────────────────────
  //  CRUD — MESES
  // ──────────────────────────────────────────────────────────
  const addMonth = async ({ label, short_label, cloneFromKey = null }) => {
    const cleanLabel = (label || '').trim().toUpperCase()
    if (!cleanLabel) return { ok: false, error: 'Nombre requerido' }
    const cleanShort = (short_label || '').trim().toUpperCase() || suggestShortLabel(cleanLabel)
    const key = makeMonthKey(cleanLabel, meses.map(m => m.key))
    const sort_order = meses.length > 0 ? Math.max(...meses.map(m => m.sort_order ?? 0)) + 1 : 0

    const { data: inserted, error: insertErr } = await supabase
      .from('meses')
      .insert({ key, label: cleanLabel, short_label: cleanShort, hidden: false, sort_order })
      .select('*')
      .single()

    if (insertErr) {
      console.error('addMonth:', insertErr)
      return { ok: false, error: insertErr.message }
    }

    if (inserted) {
      setMeses(prev => sortMeses([...prev.filter(m => m.id !== inserted.id), rowToMes(inserted)]))
    }

    // Si se clona desde otro mes: copiar clientes y proyectos activos con monto y cobro = 0
    if (cloneFromKey) {
      const cloneTable = async (table, rows) => {
        const updates = rows
          .filter(r => r.data?.[cloneFromKey] !== null && r.data?.[cloneFromKey] !== undefined)
          .map(r => {
            const newData = {
              ...r.data,
              [key]: { monto: r.data[cloneFromKey]?.monto || 0, cobro: 0 },
            }
            return supabase.from(table).update({ data: newData }).eq('id', r.id)
          })
        if (updates.length > 0) await Promise.all(updates)
      }
      await Promise.all([
        cloneTable('clientes', clientes),
        cloneTable('proyectos', proyectos),
      ])
    }

    return { ok: true, key }
  }

  const updateMonth = async (id, fields) => {
    const payload = { ...fields }
    if (payload.label !== undefined) payload.label = payload.label.trim().toUpperCase()
    if (payload.short_label !== undefined) payload.short_label = payload.short_label.trim().toUpperCase()
    const { error } = await supabase.from('meses').update(payload).eq('id', id)
    if (error) {
      console.error('updateMonth:', error)
      return { ok: false, error: error.message }
    }
    setMeses(prev => sortMeses(prev.map(m => m.id === id ? { ...m, ...payload } : m)))
    return { ok: true }
  }

  const toggleMonthHidden = async (id, currentHidden) => {
    return updateMonth(id, { hidden: !currentHidden })
  }

  const deleteMonth = async (month) => {
    const { error } = await supabase.from('meses').delete().eq('id', month.id)
    if (error) {
      console.error('deleteMonth:', error)
      return { ok: false, error: error.message }
    }
    setMeses(prev => prev.filter(m => m.id !== month.id))

    const cleanTable = async (table, rows) => {
      const updates = rows
        .filter(r => r.data && Object.prototype.hasOwnProperty.call(r.data, month.key))
        .map(r => {
          const newData = { ...r.data }
          delete newData[month.key]
          return supabase.from(table).update({ data: newData }).eq('id', r.id)
        })
      if (updates.length > 0) await Promise.all(updates)
    }
    await Promise.all([
      cleanTable('clientes', clientes),
      cleanTable('proyectos', proyectos),
    ])
    return { ok: true }
  }

  // ──────────────────────────────────────────────────────────
  return {
    // state
    clientes, proyectos, events, todos, meses, mesesTableReady, loading, error,
    // clientes
    addCliente, updateCliente, deleteCliente,
    // proyectos
    addProyecto, updateProyecto, deleteProyecto,
    // eventos
    addEvento, deleteEvento, updateEvento,
    // todos
    addTodo, toggleTodo, deleteTodo, updateTodo,
    // meses
    addMonth, updateMonth, toggleMonthHidden, deleteMonth,
  }
}
