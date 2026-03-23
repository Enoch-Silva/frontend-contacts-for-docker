import { useEffect, useMemo, useState } from 'react'
import { ToastContainer, toast } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'
import './App.css'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3300').replace(/\/$/, '')

const initialForm = {
  name: '',
  number: '',
  email: '',
}

function normalizeListResponse(payload) {
  if (Array.isArray(payload)) return payload
  if (payload && Array.isArray(payload.contacts)) return payload.contacts
  return []
}

function getErrorMessage(error) {
  if (error instanceof Error) return error.message
  return 'Ocorreu um erro inesperado.'
}

function App() {
  const [contacts, setContacts] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [formData, setFormData] = useState(initialForm)
  const [editingId, setEditingId] = useState(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedContact, setSelectedContact] = useState(null)
  const [isLoadingList, setIsLoadingList] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isDeletingId, setIsDeletingId] = useState(null)

  const totalContacts = useMemo(() => contacts.length, [contacts])

  async function request(path, options = {}) {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    })

    const contentType = response.headers.get('content-type') || ''
    const isJson = contentType.includes('application/json')
    const data = isJson ? await response.json() : await response.text()

    if (!response.ok) {
      const message =
        (isJson && data && typeof data === 'object' && data.message) ||
        `A API respondeu com ${response.status}.`
      throw new Error(message)
    }

    return data
  }

  async function loadContacts(searchValue = searchTerm) {
    setIsLoadingList(true)
    try {
      const query = searchValue.trim()
      const url = query
        ? `/contacts/list?searchForm=${encodeURIComponent(query)}`
        : '/contacts/list'
      const payload = await request(url)
      setContacts(normalizeListResponse(payload))
    } catch (error) {
      toast.error(getErrorMessage(error))
    } finally {
      setIsLoadingList(false)
    }
  }

  useEffect(() => {
    const debounceTimer = setTimeout(() => {
      loadContacts(searchTerm)
    }, 300)

    return () => clearTimeout(debounceTimer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm])

  function clearForm() {
    setFormData(initialForm)
    setEditingId(null)
  }

  function openCreateModal() {
    clearForm()
    setIsModalOpen(true)
  }

  function closeModal() {
    setIsModalOpen(false)
    clearForm()
  }

  function openDetailsModal(contact) {
    setSelectedContact(contact)
  }

  function closeDetailsModal() {
    setSelectedContact(null)
  }

  function handleInputChange(event) {
    const { name, value } = event.target
    setFormData((current) => ({
      ...current,
      [name]: value,
    }))
  }

  async function handleFormSubmit(event) {
    event.preventDefault()
    setIsSaving(true)

    try {
      const payload = {
        name: formData.name.trim(),
        number: formData.number.trim(),
        email: formData.email.trim(),
      }

      if (!payload.name || !payload.number || !payload.email) {
        throw new Error('Preencha todos os campos do contacto.')
      }

      if (editingId) {
        await request(`/contacts/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
        toast.success('Contacto atualizado com sucesso.')
      } else {
        await request('/contacts/add', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        toast.success('Contacto criado com sucesso.')
      }

      closeModal()
      await loadContacts(searchTerm)
    } catch (error) {
      toast.error(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  function startEdit(contact) {
    setEditingId(contact.id)
    setFormData({
      name: contact.name || '',
      number: String(contact.number || ''),
      email: contact.email || '',
    })
    setIsModalOpen(true)
  }

  async function deleteContact(id) {
    setIsDeletingId(id)
    try {
      await request(`/contacts/${id}`, { method: 'DELETE' })
      toast.success('Contacto removido com sucesso.')
      if (editingId === id) clearForm()
      await loadContacts(searchTerm)
    } catch (error) {
      toast.error(getErrorMessage(error))
    } finally {
      setIsDeletingId(null)
    }
  }

  return (
    <main className="app">
      <header className="hero">
        <div>
          <p className="brand">whiteContacts</p>
          <h1>Gestao moderna de contactos</h1>
          <p className="subtitle">
            Organize, pesquise e atualize os seus contactos num unico painel.
          </p>
        </div>
        <div className="stats">
          <strong>{totalContacts}</strong>
          <span>contactos encontrados</span>
        </div>
      </header>

      <section className="panel">
        <div className="search">
          <input
            type="text"
            placeholder="Pesquisar por nome..."
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
          {searchTerm && (
            <button
              type="button"
              className="search-clear"
              onClick={() => setSearchTerm('')}
              aria-label="Limpar pesquisa"
              title="Limpar pesquisa"
            >
              Limpar
            </button>
          )}
          {isLoadingList && <span className="search-hint">A pesquisar...</span>}
        </div>
        <button type="button" className="add-contact-btn" onClick={openCreateModal}>
          Adicionar contacto
        </button>
      </section>

      <section className="list">
        <h2>Lista de contactos</h2>
        {isLoadingList ? (
          <p className="empty">A carregar contactos...</p>
        ) : contacts.length === 0 ? (
          <p className="empty">Nenhum contacto encontrado.</p>
        ) : (
          <div className="contacts-table">
            <div className="contacts-head">
              <span>Nome</span>
              <span>Email</span>
              <span>Telefone</span>
              <span className="head-actions">Acoes</span>
            </div>
            <ul>
            {contacts.map((contact) => (
              <li
                key={contact.id}
                className="contact-row"
                onClick={() => openDetailsModal(contact)}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    openDetailsModal(contact)
                  }
                }}
              >
                <div className="cell-name">
                  <span className="avatar" aria-hidden="true">
                    {(contact.name || '?').trim().charAt(0).toUpperCase()}
                  </span>
                  <strong>{contact.name}</strong>
                </div>
                <a className="cell-email" href={`mailto:${contact.email}`}>
                  {contact.email}
                </a>
                <span className="cell-phone">{contact.number}</span>
                <div className="row-actions row-actions-table">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation()
                      startEdit(contact)
                    }}
                    aria-label="Editar contacto"
                    title="Editar contacto"
                  >
                    <svg viewBox="0 0 512 512" aria-hidden="true">
                      <path d="M362.7 19.3c25-25 65.5-25 90.5 0l39.5 39.5c25 25 25 65.5 0 90.5l-22.6 22.6L340.1 41.9l22.6-22.6zM312.1 69.9L32 350v112h112L442.1 181.9 312.1 51.9z" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="danger"
                    onClick={(event) => {
                      event.stopPropagation()
                      deleteContact(contact.id)
                    }}
                    disabled={isDeletingId === contact.id}
                    aria-label="Remover contacto"
                    title="Remover contacto"
                  >
                    {isDeletingId === contact.id ? (
                      <svg viewBox="0 0 384 512" aria-hidden="true">
                        <path d="M169.4 470.6c12.5 12.5 32.8 12.5 45.3 0l160-160c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L224 370.7V32c0-17.7-14.3-32-32-32s-32 14.3-32 32v338.7L54.6 265.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l160 160z" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 448 512" aria-hidden="true">
                        <path d="M135.2 17.7C140.6 7.1 151.5 0 163.5 0h121c12 0 22.9 7.1 28.3 17.7L328 32h88c17.7 0 32 14.3 32 32s-14.3 32-32 32h-16l-21.2 339.3c-1.9 30.7-27.3 54.7-58 54.7H127.2c-30.7 0-56.1-24-58-54.7L48 96H32C14.3 96 0 81.7 0 64S14.3 32 32 32h88l15.2-14.3zM171.8 144c-13.3 0-24 10.7-24 24V408c0 13.3 10.7 24 24 24s24-10.7 24-24V168c0-13.3-10.7-24-24-24zm104.4 0c-13.3 0-24 10.7-24 24V408c0 13.3 10.7 24 24 24s24-10.7 24-24V168c0-13.3-10.7-24-24-24z" />
                      </svg>
                    )}
                  </button>
                </div>
              </li>
            ))}
            </ul>
          </div>
        )}
      </section>

      {isModalOpen && (
        <div className="modal-overlay" onClick={closeModal} role="presentation">
          <div
            className="modal-content"
            role="dialog"
            aria-modal="true"
            aria-label={editingId ? 'Editar contacto' : 'Novo contacto'}
            onClick={(event) => event.stopPropagation()}
          >
            <form className="contact-form" onSubmit={handleFormSubmit}>
              <h2>{editingId ? 'Editar contacto' : 'Novo contacto'}</h2>
              <div className="grid">
                <input
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="Nome completo"
                />
                <input
                  name="number"
                  value={formData.number}
                  onChange={handleInputChange}
                  placeholder="Numero"
                />
                <input
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  placeholder="Email"
                />
              </div>
              <div className="actions">
                <button type="submit" disabled={isSaving}>
                  {isSaving ? 'A guardar...' : editingId ? 'Atualizar' : 'Adicionar'}
                </button>
                <button type="button" className="secondary" onClick={closeModal}>
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedContact && (
        <div className="modal-overlay" onClick={closeDetailsModal} role="presentation">
          <div
            className="modal-content details-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Detalhes do contacto"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="details-header">
              <span className="avatar avatar-large" aria-hidden="true">
                {(selectedContact.name || '?').trim().charAt(0).toUpperCase()}
              </span>
              <div>
                <h2>{selectedContact.name}</h2>
                <p>Detalhes do contacto</p>
              </div>
            </div>
            <div className="details-list">
              <div>
                <span>Email</span>
                <a href={`mailto:${selectedContact.email}`}>{selectedContact.email}</a>
              </div>
              <div>
                <span>Telefone</span>
                <p>{selectedContact.number}</p>
              </div>
              <div>
                <span>ID</span>
                <p>{selectedContact.id}</p>
              </div>
            </div>
            <div className="actions">
              <button
                type="button"
                onClick={() => {
                  closeDetailsModal()
                  startEdit(selectedContact)
                }}
              >
                Editar
              </button>
              <button type="button" className="secondary" onClick={closeDetailsModal}>
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
      <ToastContainer position="top-right" autoClose={2200} hideProgressBar={false} />
    </main>
  )
}

export default App
