
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'

import DropoffPicker from '../../components/DropoffPicker'
import Stamp from '../../components/Stamp'
import { PlusIcon } from '../../components/Icons'
import { EmptyState, ErrorCard, Skeleton } from '../../components/Feedback'
import { deliveryPoint, type Point } from '../../lib/deliveryMap'
import { normalizeMobile } from '../../lib/validation/register'
import { validateSavedAddress } from '../../lib/validation/address'

type Address = {
  delivery_latitude?: number | null
  delivery_longitude?: number | null
  delivery_instructions?: string | null

  id: string
  user_id: string
  recipient_name: string
  phone: string
  label: string | null
  address_line: string
  barangay: string
  city: string
  province: string
  postal_code: string | null
  is_default: boolean
  created_at: string
}

const initialForm = {
  recipient_name: '',
  phone: '',
  label: 'Home',
  address_line: '',
  barangay: '',
  city: '',
  province: '',
  postal_code: ''
}

function AddressLogbook() {
  const [loading, setLoading] = useState(true)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [signedIn, setSignedIn] = useState(false)
  const [userId, setUserId] = useState('')
  const [point, setPoint] = useState<Point | null>(null)
  const [instructions, setInstructions] = useState('')
  const [addresses, setAddresses] = useState<Address[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState(initialForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  // The form field the last validation error is about, for aria-invalid and focus.
  const [invalidField, setInvalidField] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [loadFailed, setLoadFailed] = useState(false)

  const reloadAddresses = () => setReloadKey(key => key + 1)

  const formatAddress = (address: Pick<
    Address,
    'address_line' | 'barangay' | 'city' | 'province' | 'postal_code'
  >) =>
    [
      address.address_line,
      address.barangay,
      address.city,
      address.province,
      address.postal_code,
    ]
      .filter(Boolean)
      .join(', ')

  const syncProfileAddress = async (address: Pick<
    Address,
    'address_line' | 'barangay' | 'city' | 'province' | 'postal_code'
  >) => {
    const { error: profileError } = await supabase
      .from('profiles')
      .update({ address: formatAddress(address) })
      .eq('id', userId)

    if (profileError) throw profileError
  }

  // Fetch logged-in user's addresses
  useEffect(() => {
    let cancelled = false

    const fetchAddresses = async () => {
      try {
        const { data: { user }, error: sessionError } =
          await supabase.auth.getUser()
        if (cancelled) return

        if (sessionError || !user) {
          setSignedIn(false)
          return
        }

        setSignedIn(true)
        setUserId(user.id)

        const { data, error: fetchError } = await supabase
          .from('addresses')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
        if (cancelled) return

        if (fetchError) throw fetchError

        setAddresses(data || [])
        setLoadFailed(false)
      } catch (err) {
        if (!cancelled) {
          setLoadFailed(true)
          setError(
            err instanceof Error ? err.message : 'Failed to load addresses.'
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void fetchAddresses()
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  // Handle input changes
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name } = e.target
    const value = name === 'postal_code'
      ? e.target.value.replace(/\D/g, '').slice(0, 4)
      : e.target.value
    if (['address_line', 'barangay', 'city', 'province', 'postal_code'].includes(name)) setPoint(null)

    setForm(prev => ({
      ...prev,
      [name]: value
    }))
  }

  // Open form for adding an address
  const handleAdd = () => {
    setEditingId(null)
    setPoint(null)
    setInstructions('')
    setForm(initialForm)
    setShowForm(true)
    setError('')
  }

  // Open form for editing an address
  const handleEdit = (address: Address) => {
    setEditingId(address.id)
    setPoint(deliveryPoint(address))
    setInstructions(address.delivery_instructions ?? '')

    setForm({
      recipient_name: address.recipient_name,
      phone: normalizeMobile(address.phone) ?? address.phone,
      label: address.label || 'Home',
      address_line: address.address_line,
      barangay: address.barangay,
      city: address.city,
      province: address.province,
      postal_code: address.postal_code || ''
    })

    setShowForm(true)
    setError('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Save or update address
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')

    setInvalidField(null)
    const validation = validateSavedAddress(form)
    if (!validation.ok) {
      setError(validation.error)
      if (validation.field) {
        setInvalidField(validation.field)
        const control = (e.currentTarget as HTMLFormElement).elements.namedItem(validation.field)
        if (control instanceof HTMLElement) control.focus()
      }
      return
    }

    setSaving(true)

    const addressFields = {
      ...validation.data,
      label: form.label,
      delivery_latitude: point?.latitude ?? null,
      delivery_longitude: point?.longitude ?? null,
      delivery_instructions: instructions.trim() || null,
    }

    try {
      if (editingId) {
        const { error: updateError } = await supabase
          .from('addresses')
          .update(addressFields)
          .eq('id', editingId)
          .eq('user_id', userId)

        if (updateError) throw updateError
        if (addresses.some(address => address.id === editingId && address.is_default)) {
          await syncProfileAddress(addressFields)
        }
      } else {
        const isDefault = addresses.length === 0
        const { error: insertError } = await supabase
          .from('addresses')
          .insert({
            ...addressFields,
            user_id: userId,
            is_default: isDefault
          })

        if (insertError) throw insertError
        if (isDefault) await syncProfileAddress(addressFields)
      }

      setForm(initialForm)
      setShowForm(false)
      setEditingId(null)

      reloadAddresses()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to save address.'
      )
    } finally {
      setSaving(false)
    }
  }

  // Delete address
  const handleDelete = async (id: string) => {
    setError('')
    setNotice('')

    const { error: deleteError } = await supabase
      .from('addresses')
      .delete()
      .eq('id', id)
      .eq('user_id', userId)

    if (deleteError) {
      setError(deleteError.message)
      return
    }

    setConfirmDeleteId(null)
    setNotice('Address deleted.')
    reloadAddresses()
  }

  // Back to the Delete button that opened the question, so keyboard users keep their place.
  const cancelDelete = (id: string) => {
    setConfirmDeleteId(null)
    window.setTimeout(() => document.getElementById(`delete-address-${id}`)?.focus(), 0)
  }

  // Set default address
  const handleSetDefault = async (id: string) => {
    setError('')

    try {
      const address = addresses.find(item => item.id === id)
      if (!address) throw new Error('The selected address could not be found.')

      const { error: resetError } = await supabase
        .from('addresses')
        .update({ is_default: false })
        .eq('user_id', userId)

      if (resetError) throw resetError

      const { error: updateError } = await supabase
        .from('addresses')
        .update({ is_default: true })
        .eq('id', id)
        .eq('user_id', userId)

      if (updateError) throw updateError

      await syncProfileAddress(address)
      reloadAddresses()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to update default address.'
      )
      reloadAddresses()
    }
  }

  if (loading) {
    return (
      <div className="page page-column">
        <Skeleton label="Checking your account..." />
      </div>
    )
  }

  if (!signedIn) {
    return (
      <main className="page page-column stack">
        <h1>Address logbook</h1>
        <div className="empty-state">
          <Stamp state="slot" size={96} />
          {error
            ? <p role="alert">{error}</p>
            : <p>You must sign in to access the address logbook.</p>}
          <Link className="btn" to="/login">
            Log in
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="page page-column address-logbook stack">

      {/* Header */}
      <div className="address-card-header">
        <div>
          <h1>
            Address logbook
          </h1>
          <p>
            Manage your saved delivery addresses.
          </p>
        </div>

        <button
          type="button"
          onClick={showForm ? () => {
            setShowForm(false)
            setEditingId(null)
            setForm(initialForm)
          } : handleAdd}
          className={showForm ? 'btn btn-secondary' : 'btn'}
        >
          {showForm ? 'Cancel' : <><PlusIcon /> Add address</>}
        </button>
      </div>

      {/* Error Message */}
      {error && <ErrorCard message={error} />}
      <div role="status">{notice && <p className="notice notice-success">{notice}</p>}</div>

      {/* Add / Edit Address Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="form-card"
        >
          <h2 className="m-0">
            {editingId ? 'Edit delivery address' : 'Add a delivery address'}
          </h2>

          <div className="address-form-fields">

            <div className="field">
            <label htmlFor="address-recipient-name">Recipient name</label>
            <input
                id="address-recipient-name"
                name="recipient_name"
                aria-invalid={invalidField === 'recipient_name' ? true : undefined}
                value={form.recipient_name}
                onChange={handleChange}
                autoComplete="name"
                maxLength={50}
                required
              />
            </div>

            <div className="field">
            <label htmlFor="address-phone">Phone number</label>
            <input
                id="address-phone"
                type="tel"
                name="phone"
                aria-invalid={invalidField === 'phone' ? true : undefined}
                value={form.phone}
                onChange={handleChange}
                autoComplete="tel"
                inputMode="tel"
                placeholder="+639XXXXXXXXX"
                maxLength={20}
                required
              />
            </div>

            <div className="field">
            <label htmlFor="address-label">Address label</label>
            <select
                id="address-label"
                name="label"
                value={form.label}
                onChange={handleChange}
              >
                <option value="Home">Home</option>
                <option value="Work">Work</option>
                <option value="Office">Office</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="field">
            <label htmlFor="address-line">House number and street</label>
            <input
                id="address-line"
                name="address_line"
                aria-invalid={invalidField === 'address_line' ? true : undefined}
                autoComplete="address-line1"
                value={form.address_line}
                onChange={handleChange}
                maxLength={255}
                required
              />
            </div>

            <div className="field">
            <label htmlFor="address-barangay">Barangay</label>
            <input
                id="address-barangay"
                name="barangay"
                aria-invalid={invalidField === 'barangay' ? true : undefined}
                autoComplete="address-level3"
                value={form.barangay}
                onChange={handleChange}
                maxLength={100}
                required
              />
            </div>

            <div className="field">
            <label htmlFor="address-city">City or municipality</label>
            <input
                id="address-city"
                name="city"
                aria-invalid={invalidField === 'city' ? true : undefined}
                autoComplete="address-level2"
                value={form.city}
                onChange={handleChange}
                maxLength={100}
                required
              />
            </div>

            <div className="field">
            <label htmlFor="address-province">Province</label>
            <input
                id="address-province"
                name="province"
                aria-invalid={invalidField === 'province' ? true : undefined}
                autoComplete="address-level1"
                value={form.province}
                onChange={handleChange}
                maxLength={100}
                required
              />
            </div>

            <div className="field">
            <label htmlFor="address-postal-code">Postal code (optional, 4 digits)</label>
            <input
                id="address-postal-code"
                name="postal_code"
                aria-invalid={invalidField === 'postal_code' ? true : undefined}
                autoComplete="postal-code"
                value={form.postal_code}
                onChange={handleChange}
                inputMode="numeric"
                pattern="[0-9]{4}"
                maxLength={4}
              />
            </div>

          </div>

          <DropoffPicker key={JSON.stringify([form.address_line, form.barangay, form.city, form.province, form.postal_code])}
            point={point} onChange={setPoint} />
          <div className="field">
            <label htmlFor="saved-delivery-instructions">Delivery instructions (optional)</label>
            <input id="saved-delivery-instructions" value={instructions} maxLength={500}
              onChange={event => setInstructions(event.target.value)} />
          </div>

          <button
            className="btn btn-block"
            type="submit"
            disabled={saving}
          >
            {saving
              ? 'Saving...'
              : editingId
                ? 'Update address'
                : 'Save address'}
          </button>
        </form>
      )}

      {/* Saved Addresses. A failed load says so instead of showing an empty list. */}
      {loadFailed ? (
        <ErrorCard message="We couldn’t load your saved addresses." onRetry={() => {
          setError('')
          setLoading(true)
          reloadAddresses()
        }} />
      ) : (
        <section className="stack" aria-labelledby="saved-addresses-heading">
          <h2 id="saved-addresses-heading" className="m-0">
            Saved addresses ({addresses.length})
          </h2>

          {addresses.length === 0 ? (
            <EmptyState message="You don’t have any saved addresses yet.">
              {!showForm && (
                <button type="button" className="btn btn-secondary" onClick={handleAdd}>
                  Add your first address
                </button>
              )}
            </EmptyState>
          ) : (
            <ul className="address-list" role="list">

              {addresses.map(address => (
                <li key={address.id}>
                  <article className="card">
                    <div className="card-section">
                      <div className="address-card-header">
                        <h3>
                          {address.label || 'Other'}
                        </h3>

                        {address.is_default && (
                          <span className="stamp-chip">
                            <Stamp state="delivered" size={20} />
                            Default
                          </span>
                        )}
                      </div>
                      <p className="tabular">{address.recipient_name} · {address.phone}</p>
                      <p>
                        {[
                          address.address_line,
                          address.barangay,
                          address.city,
                          address.province,
                          address.postal_code
                        ].filter(Boolean).join(', ')}
                      </p>
                    </div>

                    <div className="card-section address-card-actions py-0">
                      <button
                        type="button"
                        onClick={() => handleEdit(address)}
                        className="btn-text"
                        aria-label={`Edit ${address.label || 'Other'} address`}
                      >
                        Edit
                      </button>

                      {!address.is_default && (
                        <button
                          type="button"
                          onClick={() => handleSetDefault(address.id)}
                          className="btn-text"
                        >
                          Set as default
                        </button>
                      )}

                      {confirmDeleteId === address.id ? (
                        <div className="confirm-inline ms-auto" role="group" aria-label={`Delete ${address.label || 'Other'} address`}>
                          <p>Delete this address? This cannot be undone.</p>
                          <button
                            type="button"
                            className="btn btn-danger-solid"
                            autoFocus
                            onClick={() => void handleDelete(address.id)}
                          >
                            Yes, delete
                          </button>
                          <button type="button" className="btn btn-secondary" onClick={() => cancelDelete(address.id)}>
                            Keep address
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          id={`delete-address-${address.id}`}
                          onClick={() => { setNotice(''); setConfirmDeleteId(address.id) }}
                          className="btn-text btn-danger ms-auto"
                          aria-label={`Delete ${address.label || 'Other'} address`}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </article>
                </li>
              ))}

            </ul>
          )}
        </section>
      )}

      {/* Back to Account */}
      <div className="settings-list">
        <Link className="settings-action" to="/settings">
          Back to Settings
        </Link>
      </div>

    </main>
  )
}

export default AddressLogbook
