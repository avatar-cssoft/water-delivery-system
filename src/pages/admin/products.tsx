import ProductPhotoPlaceholder from '../../components/ProductPhotoPlaceholder'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { Skeleton } from '../../components/Feedback'
import StaffPage from '../../components/StaffPage'

type Product = {
  id: number
  name: string
  description: string | null
  price: number
  stock: number
  container_size: string
  is_listed?: boolean
}

function Products() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState<{ kind: 'error' | 'success'; text: string } | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('')
  const [stock, setStock] = useState('')
  const [containerAmount, setContainerAmount] = useState('')
  const [containerUnit, setContainerUnit] = useState('Gallons')
  const [listed, setListed] = useState(true)

  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [showForm, setShowForm] = useState(false)

  useEffect(() => {
    const loadProducts = async () => {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('id', { ascending: true })

      if (error) {
        console.error(error)
        setLoading(false)
        return
      }

      setProducts(data || [])
      setLoading(false)
    }

    loadProducts()
  }, [])

  const getProducts = async () => {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('id', { ascending: true })

    if (error) {
      console.error(error)
      return
    }

    setProducts(data || [])
  }

  const resetForm = () => {
    setName('')
    setDescription('')
    setPrice('')
    setStock('')
    setContainerAmount('')
    setContainerUnit('Gallons')
    setListed(true)
    setEditingProduct(null)
    setShowForm(false)
  }

  const addProduct = async (e: React.FormEvent) => {
    e.preventDefault()

    const containerSize = `${containerAmount} ${containerUnit}`

    const { error } = await supabase.from('products').insert({
      name: name.trim(),
      description: description.trim() || null,
      price: Number(price),
      stock: Number(stock),
      container_size: containerSize,
      ...(!listed && { is_listed: false }),
    })

    if (error) {
      console.error(error)
      setNotice({ kind: 'error', text: 'The product could not be saved. Check the details and try again.' })
      return
    }

    setNotice({ kind: 'success', text: 'Product added.' })

    await getProducts()
    resetForm()
  }

  const startEdit = (product: Product) => {
    setEditingProduct(product)

    setName(product.name)
    setDescription(product.description || '')
    setPrice(String(product.price))
    setStock(String(product.stock))
    setListed(product.is_listed !== false)

    const parts = product.container_size.split(' ')

    if (parts.length >= 2) {
      setContainerAmount(parts[0])
      setContainerUnit(parts.slice(1).join(' '))
    } else {
      setContainerAmount(product.container_size)
      setContainerUnit('Gallons')
    }

    setShowForm(true)
  }

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!editingProduct) {
      return
    }

    const containerSize = `${containerAmount} ${containerUnit}`

    const { error } = await supabase
      .from('products')
      .update({
        name: name.trim(),
        description: description.trim() || null,
        price: Number(price),
        stock: Number(stock),
        container_size: containerSize,
        ...((editingProduct.is_listed !== undefined || !listed) && { is_listed: listed }),
      })
      .eq('id', editingProduct.id)

    if (error) {
      console.error(error)
      setNotice({ kind: 'error', text: 'The changes could not be saved. Check the details and try again.' })
      return
    }

    setNotice({ kind: 'success', text: 'Product updated.' })

    await getProducts()
    resetForm()
  }

  const deleteProduct = async (id: number) => {
    setConfirmDeleteId(null)

    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', id)

    if (error) {
      console.error(error)
      // 23503: the product is on past orders, which must keep their history lines.
      setNotice({
        kind: 'error',
        text: error.code === '23503'
          ? 'This product is on past orders, so it can’t be deleted. Edit it and untick Show in customer catalog to hide it from customers instead.'
          : 'The product could not be deleted. Try again.',
      })
      return
    }

    setNotice({ kind: 'success', text: 'Product deleted.' })

    await getProducts()
  }

  return (
    <StaffPage
      title="Products"
      description="What customers can order, with price and stock."
      actions={
        <>
          <Link className="btn btn-secondary" to="/admin">
            Back to admin
          </Link>

          <button
            className="btn"
            onClick={() => {
              if (showForm) {
                resetForm()
              } else {
                setShowForm(true)
              }
            }}
          >
            {showForm ? 'Cancel' : 'Add product'}
          </button>
        </>
      }
    >
      {notice && (
        <div className={`notice ${notice.kind === 'error' ? 'notice-error' : 'notice-success'}`}>
          <p role={notice.kind === 'error' ? 'alert' : 'status'}>{notice.text}</p>
        </div>
      )}

      {showForm && (
        <form className="product-editor" onSubmit={editingProduct ? saveProduct : addProduct}>
          <h2>{editingProduct ? 'Edit product' : 'Add product'}</h2>

          <div>
            <label htmlFor="product-name">Product name</label>
            <input
              id="product-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div>
            <label htmlFor="product-description">Description (include what comes with the refill)</label>
            <textarea
              id="product-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="product-price">Price</label>
            <input
              id="product-price"
              type="number"
              step="0.01"
              min="0"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              required
            />
          </div>

          <div>
            <label htmlFor="product-stock">Stock</label>
            <input
              id="product-stock"
              type="number"
              min="0"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              required
            />
          </div>

          <div>
            <label htmlFor="product-size">Container size</label>

            <input
              id="product-size"
              type="number"
              min="0"
              step="0.01"
              value={containerAmount}
              onChange={(e) => setContainerAmount(e.target.value)}
              required
            />

          </div>

          <div>
            <label htmlFor="container-unit">Container unit</label>
            <select
              id="container-unit"
              value={containerUnit}
              onChange={(e) => setContainerUnit(e.target.value)}
            >
              <option value="Gallons">Gallons</option>
              <option value="Liters">Liters</option>
              <option value="Milliliters">Milliliters</option>
            </select>
          </div>

          <label className="product-listing-option">
            <input type="checkbox" checked={listed} onChange={event => setListed(event.target.checked)} />
            Show in customer catalog
          </label>

          <button type="submit" className="btn">
            {editingProduct ? 'Save changes' : 'Add product'}
          </button>

          {editingProduct && (
            <button type="button" className="btn btn-secondary" onClick={resetForm}>
              Cancel Edit
            </button>
          )}
        </form>
      )}

      <h2>All products</h2>

      {loading ? (
        <Skeleton label="Loading products..." rows={3} />
      ) : products.length === 0 ? (
        <p>No products available.</p>
      ) : (
        <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Product</th>
              <th>Description</th>
              <th>Container size</th>
              <th>Price</th>
              <th>Stock</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {products.map((product) => (
              <tr key={product.id}>
                <td className="num">{product.id}</td>
                <td>
                  <div className="inventory-product">
                    <ProductPhotoPlaceholder />
                    <div>{product.name}{product.is_listed === false && <p>Hidden from catalog</p>}</div>
                  </div>
                </td>
                <td>{product.description || 'No description'}</td>
                <td>{product.container_size}</td>
                <td className="num">₱{Number(product.price).toFixed(2)}</td>
                <td className="num">{product.stock}</td>
                <td>
                  {confirmDeleteId === product.id ? (
                    <div className="confirm-inline" role="group" aria-label={`Delete ${product.name}`}>
                      <p>Delete {product.name}? This cannot be undone.</p>
                      <button className="btn btn-danger-solid" onClick={() => deleteProduct(product.id)}>
                        Yes, delete
                      </button>
                      <button className="btn btn-secondary" onClick={() => setConfirmDeleteId(null)}>
                        Keep product
                      </button>
                    </div>
                  ) : (
                    <div className="actions">
                      <button className="btn btn-secondary" onClick={() => startEdit(product)}>
                        Edit
                      </button>
                      <button className="btn btn-secondary btn-danger" onClick={() => setConfirmDeleteId(product.id)}>
                        Delete
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}
    </StaffPage>
  )
}

export default Products
