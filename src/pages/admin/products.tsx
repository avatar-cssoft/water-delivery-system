import ProductPhotoPlaceholder from '../../components/ProductPhotoPlaceholder'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { appPath } from '../../lib/navigation'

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
      alert(error.message)
      return
    }

    alert('Product added successfully.')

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
      alert(error.message)
      return
    }

    alert('Product updated successfully.')

    await getProducts()
    resetForm()
  }

  const deleteProduct = async (id: number) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this product?',
    )

    if (!confirmed) {
      return
    }

    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', id)

    if (error) {
      console.error(error)
      // 23503: the product is on past orders, which must keep their history lines.
      alert(error.code === '23503'
        ? 'This product is on past orders, so it can’t be deleted. Edit it and untick Listed to hide it from customers instead.'
        : error.message)
      return
    }

    alert('Product deleted successfully.')

    await getProducts()
  }

  return (
    <div>
      <h1>Products</h1>

      <div className="flex flex-wrap gap-3">
        <button onClick={() => (window.location.href = appPath('/admin'))}>
          Back to Admin Dashboard
        </button>


        <button
          onClick={() => {
            if (showForm) {
              resetForm()
            } else {
              setShowForm(true)
            }
          }}
        >
          {showForm ? 'Cancel' : 'Add Product'}
        </button>
      </div>

      {showForm && (
        <form className="product-editor" onSubmit={editingProduct ? saveProduct : addProduct}>
          <h2>{editingProduct ? 'Edit Product' : 'Add Product'}</h2>

          <div>
            <label htmlFor="product-name">Product Name</label>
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
            <label htmlFor="product-size">Container Size</label>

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

          <button type="submit">
            {editingProduct ? 'Save Changes' : 'Add Product'}
          </button>

          {editingProduct && (
            <button type="button" onClick={resetForm}>
              Cancel Edit
            </button>
          )}
        </form>
      )}

      <hr />

      <h3>Product List</h3>

      {loading ? (
        <p>Loading products...</p>
      ) : products.length === 0 ? (
        <p>No products available.</p>
      ) : (
        <table border={1}>
          <thead>
            <tr>
              <th>ID</th>
              <th>Product</th>
              <th>Description</th>
              <th>Container Size</th>
              <th>Price</th>
              <th>Stock</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {products.map((product) => (
              <tr key={product.id}>
                <td>{product.id}</td>
                <td>
                  <div className="inventory-product">
                    <ProductPhotoPlaceholder />
                    <div>{product.name}{product.is_listed === false && <p>Hidden from catalog</p>}</div>
                  </div>
                </td>
                <td>{product.description || 'No description'}</td>
                <td>{product.container_size}</td>
                <td>₱{Number(product.price).toFixed(2)}</td>
                <td>{product.stock}</td>
                <td>
                  <button onClick={() => startEdit(product)}>
                    Edit
                  </button>

                  {' '}

                  <button onClick={() => deleteProduct(product.id)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

export default Products
