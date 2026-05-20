import React, { useEffect, useRef, useState } from 'react';
import { getFoodList, deleteFood, addFood, updateFood } from '../../services/foodService';
import { toast } from 'react-toastify';

const CATEGORIES = ['Rice', 'Kottu', 'Salad', 'Soup', 'Beverages', 'Desserts'];
const EMPTY_FORM = { name: '', description: '', price: '', category: 'Rice' };

/* ── Spice / Food Level chip input ── */
const LevelChips = ({ levels, setLevels }) => {
  const [input, setInput] = useState('');

  const add = () => {
    const v = input.trim();
    if (!v) return;
    if (!levels.includes(v)) setLevels(prev => [...prev, v]);
    setInput('');
  };

  return (
    <div>
      <div className="d-flex gap-2 mb-2">
        <input
          className="form-control form-control-sm"
          placeholder="e.g. Mild, Medium, Spicy…"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
          style={{ background: 'rgba(255,255,255,0.07)', color: '#e8e4da', border: '1px solid rgba(201,168,76,0.2)' }}
        />
        <button type="button" className="btn btn-sm btn-outline-secondary flex-shrink-0" onClick={add} style={{ whiteSpace: 'nowrap' }}>
          <i className="bi bi-plus me-1"></i>Add
        </button>
      </div>
      {levels.length > 0 && (
        <div className="d-flex flex-wrap gap-2">
          {levels.map(lv => (
            <span key={lv} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(201,168,76,0.12)', border: '1px solid rgba(201,168,76,0.3)', color: 'var(--gold)', fontSize: '0.8rem', fontWeight: 600, padding: '4px 10px', borderRadius: 20 }}>
              {lv}
              <button type="button" onClick={() => setLevels(prev => prev.filter(l => l !== lv))}
                style={{ background: 'none', border: 'none', color: 'var(--gold)', cursor: 'pointer', padding: 0, lineHeight: 1, fontSize: '0.75rem' }}>
                <i className="bi bi-x-lg"></i>
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

/* ── Customizable sub-modal ── */
const CustomizeModal = ({ onAdd, onClose }) => {
  const [thing, setThing] = useState('');
  const [options, setOptions] = useState('');
  const handle = () => {
    const t = thing.trim();
    const o = options.split(',').map(s => s.trim()).filter(Boolean);
    if (!t || o.length === 0) { toast.error('Enter a name and at least one option.'); return; }
    onAdd({ thing: t, options: o });
    onClose();
  };
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', zIndex: 1070, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      onClick={onClose}>
      <div style={{ background: '#1a1a1a', border: '1px solid rgba(201,168,76,0.3)', borderRadius: 14, padding: '1.6rem', width: 360, maxWidth: '90vw' }}
        onClick={e => e.stopPropagation()}>
        <h6 className="fw-bold mb-3" style={{ color: 'var(--gold)' }}><i className="bi bi-sliders2 me-2"></i>Add Customizable Option</h6>
        <label className="form-label small">Option Name</label>
        <input className="form-control mb-3" placeholder="e.g. Cheese" value={thing} onChange={e => setThing(e.target.value)} autoFocus />
        <label className="form-label small">Choices <span className="text-muted">(comma-separated)</span></label>
        <input className="form-control mb-3" placeholder="e.g. Small, Medium, Extra" value={options} onChange={e => setOptions(e.target.value)} />
        <div className="d-flex gap-2 justify-content-end">
          <button className="btn btn-outline-secondary btn-sm" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary btn-sm" onClick={handle}>Add</button>
        </div>
      </div>
    </div>
  );
};

/* ── Food Form Modal (Add / Edit) ── */
const FoodModal = ({ mode, initial, onClose, onSaved }) => {
  const [data, setData] = useState(initial?.form || EMPTY_FORM);
  const [spiceLevels, setSpiceLevels] = useState(initial?.spiceLevels || []);
  const [customizables, setCustomizables] = useState(initial?.customizables || []);
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState(initial?.imageUrl || null);
  const [submitting, setSubmitting] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);

  const handleField = e => setData(p => ({ ...p, [e.target.name]: e.target.value }));
  const handleImage = e => {
    const f = e.target.files[0];
    if (!f) return;
    setImage(f);
    setPreview(URL.createObjectURL(f));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (mode === 'add' && !image) { toast.error('Please upload an image.'); return; }
    if (!data.name.trim()) { toast.error('Food name is required.'); return; }
    if (!data.price || Number(data.price) <= 0) { toast.error('Enter a valid price.'); return; }
    setSubmitting(true);
    try {
      const customizationOptions = { spiceLevels, ingredientsToAvoid: [], customizables };
      if (mode === 'add') {
        await addFood({ ...data, price: Number(data.price), customizationOptions }, image);
        toast.success('Food added successfully!');
      } else {
        await updateFood(initial.id, { ...data, price: Number(data.price), customizationOptions }, image);
        toast.success('Food updated successfully!');
      }
      onSaved();
      onClose();
    } catch (err) {
      const msg = err?.response?.data?.message || err?.response?.data || null;
      toast.error(msg || (mode === 'add' ? 'Failed to add food.' : 'Failed to update food.'));
    } finally {
      setSubmitting(false);
    }
  };

  const removeCustomizable = thing => setCustomizables(prev => prev.filter(c => c.thing !== thing));

  return (
    <>
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', zIndex: 1055, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', overflowY: 'auto' }}
        onClick={onClose}>
        <div style={{ background: '#1a1a1a', border: '1px solid rgba(201,168,76,0.2)', borderRadius: 18, width: '100%', maxWidth: 640, padding: '1.75rem', position: 'relative' }}
          onClick={e => e.stopPropagation()}>

          {/* Header */}
          <div className="d-flex justify-content-between align-items-center mb-4">
            <h5 className="fw-bold mb-0">
              <i className={`bi ${mode === 'add' ? 'bi-plus-circle' : 'bi-pencil-square'} me-2`} style={{ color: 'var(--gold)' }}></i>
              {mode === 'add' ? 'Add New Food' : 'Edit Food'}
            </h5>
            <button className="btn-close btn-close-white" onClick={onClose} />
          </div>

          <form onSubmit={handleSubmit}>
            <div className="row g-3">

              {/* Image upload */}
              <div className="col-12 text-center">
                <label htmlFor="foodImgInput" style={{ cursor: 'pointer', display: 'inline-block' }}>
                  <div style={{ width: 110, height: 88, borderRadius: 12, overflow: 'hidden', border: '2px dashed rgba(201,168,76,0.35)', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#202020', transition: 'border-color 0.2s' }}>
                    {preview
                      ? <img src={preview} alt="preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      : <div className="text-center"><i className="bi bi-cloud-upload fs-3 text-muted d-block"></i><small className="text-muted" style={{ fontSize: '0.68rem' }}>Upload</small></div>}
                  </div>
                  <small className="text-muted d-block mt-1" style={{ fontSize: '0.72rem' }}>
                    {mode === 'edit' ? 'Click to change image' : 'Click to upload *'}
                  </small>
                </label>
                <input type="file" id="foodImgInput" hidden onChange={handleImage} accept="image/*" />
              </div>

              {/* Name */}
              <div className="col-md-6">
                <label className="form-label small">Food Name *</label>
                <input name="name" className="form-control" placeholder="e.g. Chicken Biriyani"
                  value={data.name} onChange={handleField} required />
              </div>

              {/* Category */}
              <div className="col-md-3">
                <label className="form-label small">Category</label>
                <select name="category" className="form-select" value={data.category} onChange={handleField}>
                  {CATEGORIES.map(c => <option key={c} style={{ background: '#1a1a1a' }}>{c}</option>)}
                </select>
              </div>

              {/* Price */}
              <div className="col-md-3">
                <label className="form-label small">Price (Rs.) *</label>
                <input name="price" type="number" className="form-control" placeholder="850" min="1"
                  value={data.price} onChange={handleField} required />
              </div>

              {/* Description */}
              <div className="col-12">
                <label className="form-label small">Description *</label>
                <textarea name="description" className="form-control" rows="2" placeholder="Describe the dish..."
                  value={data.description} onChange={handleField} required />
              </div>

              {/* Spice / Food Levels */}
              <div className="col-12">
                <label className="form-label small d-block mb-2">
                  <i className="bi bi-thermometer-half me-1" style={{ color: 'var(--gold)' }}></i>
                  Spice / Food Levels <span className="text-muted">(press Enter or click Add)</span>
                </label>
                <LevelChips levels={spiceLevels} setLevels={setSpiceLevels} />
              </div>

              {/* Customizable Ingredients */}
              <div className="col-12">
                <div className="d-flex align-items-center justify-content-between mb-2">
                  <label className="form-label small mb-0">
                    <i className="bi bi-sliders2 me-1" style={{ color: 'var(--gold)' }}></i>
                    Customizable Options <span className="text-muted">(optional)</span>
                  </label>
                  <button type="button" className="btn btn-outline-secondary btn-sm px-2" onClick={() => setShowCustomize(true)}>
                    <i className="bi bi-plus me-1"></i>Add
                  </button>
                </div>
                {customizables.length === 0
                  ? <p className="text-muted small mb-0">No customizable options added.</p>
                  : (
                    <div className="d-flex flex-wrap gap-2">
                      {customizables.map(c => (
                        <div key={c.thing} style={{ background: 'rgba(201,168,76,0.09)', border: '1px solid rgba(201,168,76,0.22)', borderRadius: 10, padding: '0.4rem 0.75rem' }}>
                          <div className="d-flex align-items-center gap-2">
                            <span style={{ color: 'var(--gold)', fontWeight: 600, fontSize: '0.8rem' }}>{c.thing}</span>
                            <button type="button" onClick={() => removeCustomizable(c.thing)}
                              style={{ background: 'none', border: 'none', color: 'rgba(200,196,188,0.5)', cursor: 'pointer', padding: 0, lineHeight: 1, fontSize: '0.72rem' }}>
                              <i className="bi bi-x-lg"></i>
                            </button>
                          </div>
                          <div className="d-flex flex-wrap gap-1 mt-1">
                            {c.options.map(opt => (
                              <span key={opt} className="badge" style={{ background: 'rgba(255,255,255,0.08)', color: '#c0b89a', fontSize: '0.68rem' }}>{opt}</span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
              </div>

              {/* Actions */}
              <div className="col-12 d-flex justify-content-end gap-2 pt-2" style={{ borderTop: '1px solid rgba(255,255,255,0.07)' }}>
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onClose}>Cancel</button>
                <button type="submit" className="btn btn-primary btn-sm px-4" disabled={submitting}>
                  {submitting
                    ? <span className="spinner-border spinner-border-sm me-1" />
                    : <i className={`bi ${mode === 'add' ? 'bi-plus-circle' : 'bi-check2'} me-1`}></i>}
                  {mode === 'add' ? 'Add Food' : 'Save Changes'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {showCustomize && (
        <CustomizeModal
          onAdd={entry => setCustomizables(prev => {
            const exists = prev.find(c => c.thing === entry.thing);
            return exists ? prev.map(c => c.thing === entry.thing ? entry : c) : [...prev, entry];
          })}
          onClose={() => setShowCustomize(false)}
        />
      )}
    </>
  );
};

/* ─── Main page ─── */
const AvailableFoods = () => {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null); // null | { mode: 'add' } | { mode: 'edit', ...food }

  const load = async () => {
    try { setList(await getFoodList()); }
    catch { toast.error('Failed to load foods.'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this food item?')) return;
    try { await deleteFood(id); toast.success('Deleted.'); load(); }
    catch { toast.error('Delete failed.'); }
  };

  const openEdit = (food) => {
    setModal({
      mode: 'edit',
      id: food.id,
      imageUrl: food.imageUrl,
      form: { name: food.name, description: food.description, price: String(food.price), category: food.category || 'Rice' },
      spiceLevels: food.customizationOptions?.spiceLevels || [],
      customizables: food.customizationOptions?.customizables || [],
    });
  };

  const filtered = list.filter(f =>
    !search || f.name?.toLowerCase().includes(search.toLowerCase()) || f.category?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="py-4 px-3">
      {/* Header */}
      <div className="d-flex align-items-center justify-content-between mb-4 flex-wrap gap-3">
        <h4 className="mb-0 fw-bold">
          <i className="bi bi-grid me-2" style={{ color: 'var(--gold)' }}></i>Available Foods
          <span className="badge bg-secondary ms-2">{list.length}</span>
        </h4>
        <div className="d-flex gap-2">
          <div className="position-relative">
            <i className="bi bi-search position-absolute" style={{ left: 10, top: '50%', transform: 'translateY(-50%)', color: 'rgba(201,168,76,0.6)', fontSize: '0.85rem', pointerEvents: 'none' }}></i>
            <input
              className="form-control form-control-sm"
              placeholder="Search foods..."
              style={{ width: 200, paddingLeft: '2rem' }}
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <button className="btn btn-primary btn-sm px-3" onClick={() => setModal({ mode: 'add' })}>
            <i className="bi bi-plus-circle me-1"></i>Add Food
          </button>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="text-center py-5"><div className="spinner-border" style={{ color: 'var(--gold)' }}></div></div>
      ) : filtered.length === 0 ? (
        <p className="text-muted text-center py-5">No foods found.</p>
      ) : (
        <div className="card">
          <table className="table table-hover mb-0 align-middle">
            <thead>
              <tr>
                <th style={{ width: 72 }}>Image</th>
                <th>Name</th>
                <th>Category</th>
                <th>Price</th>
                <th>Levels</th>
                <th style={{ width: 110 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(item => (
                <tr key={item.id}>
                  <td>
                    <img src={item.imageUrl} alt={item.name} width={60} height={48} style={{ objectFit: 'cover', borderRadius: 8, border: '1px solid rgba(255,255,255,0.07)' }} />
                  </td>
                  <td>
                    <div className="fw-semibold">{item.name}</div>
                    {item.description && <div className="small text-muted text-truncate" style={{ maxWidth: 220 }}>{item.description}</div>}
                  </td>
                  <td>
                    <span className="badge" style={{ background: 'rgba(201,168,76,0.15)', color: 'var(--gold)', fontSize: '0.75rem' }}>{item.category}</span>
                  </td>
                  <td className="fw-semibold">Rs.{item.price}</td>
                  <td>
                    {item.customizationOptions?.spiceLevels?.length > 0
                      ? <div className="d-flex flex-wrap gap-1">
                          {item.customizationOptions.spiceLevels.map(l => (
                            <span key={l} style={{ background: 'rgba(244,162,78,0.12)', color: '#f4a24e', fontSize: '0.68rem', padding: '2px 8px', borderRadius: 20, border: '1px solid rgba(244,162,78,0.25)' }}>{l}</span>
                          ))}
                        </div>
                      : <span className="text-muted small">—</span>}
                  </td>
                  <td>
                    <div className="d-flex gap-1">
                      <button className="btn btn-sm btn-outline-warning px-2" title="Edit" onClick={() => openEdit(item)}>
                        <i className="bi bi-pencil"></i>
                      </button>
                      <button className="btn btn-sm btn-outline-danger px-2" onClick={() => handleDelete(item.id)} title="Delete">
                        <i className="bi bi-trash"></i>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add / Edit modal */}
      {modal && (
        <FoodModal
          mode={modal.mode}
          initial={modal.mode === 'edit' ? modal : null}
          onClose={() => setModal(null)}
          onSaved={load}
        />
      )}
    </div>
  );
};

export default AvailableFoods;
