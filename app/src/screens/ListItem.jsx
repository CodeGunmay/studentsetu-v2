import { useState } from 'react';
import { ArrowRight, Camera, CheckCheck, Gift, Repeat, Tag, X } from 'lucide-react';
import api, { USE_MOCK } from '../api';
import { useApp } from '../context/AppContext';
import { rupees, CATEGORY_ART } from '../lib/format';
import { TopBar, SectionHeader } from '../ui/Chrome';
import Button from '../ui/Button';
import { CategoryIcon } from '../ui/Cards';
import { ChipInput, Field, SelectInput } from '../ui/Inputs';
import { MODE_STYLE } from '../lib/format';

const CATEGORIES = ['Books', 'Notes', 'Calculator', 'Lab equipment', 'Electronics', 'Stationery', 'Clothing', 'Other'];
const CONDITIONS = ['New', 'Like new', 'Good', 'Fair'];
const PICKUPS = ['Main gate', 'Library', 'Canteen', 'CS/IT block', 'Boys hostel', 'Girls hostel'];

/** Shrink a picked photo to 1280px on its long side and re-encode as JPEG (drops location data). */
async function resizePhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = url;
    });
    const scale = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.8);
  } finally {
    URL.revokeObjectURL(url);
  }
}

const MODES = [
  { value: 'free', label: 'Free', icon: Gift },
  { value: 'barter', label: 'Barter', icon: Repeat },
  { value: 'sell', label: 'Sell', icon: Tag },
];

/** List an item: five fields, then it is on the board instantly. */
export default function ListItem() {
  const { goBack, push, goTab, toast } = useApp();
  const [form, setForm] = useState({
    title: '',
    category: '',
    mode: 'free',
    wants: [],
    price: '',
    condition: 'Good',
    description: '',
    pickupSpot: '',
  });
  const [photos, setPhotos] = useState([]);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [listed, setListed] = useState(null);

  const set = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (form.title.trim().length < 3) next.title = 'Give it a clear title (3+ characters)';
    if (!form.pickupSpot.trim()) next.pickupSpot = 'Pick a pickup spot';
    else if (form.pickupSpot.trim().length > 40) next.pickupSpot = 'Pickup spot is too long — 40 characters max';
    if (!form.category) next.category = 'Pick a category so people can find it';
    if (form.mode === 'barter' && !form.wants.length) next.wants = 'Say what you want in return';
    if (form.mode === 'sell') {
      const price = Number(form.price);
      if (!form.price || !Number.isFinite(price) || price <= 0) next.price = 'Enter a price in rupees';
      else if (price > 100000) next.price = 'That looks like a typo — keep it under ₹1,00,000';
    }
    setErrors(next);
    return !Object.keys(next).length;
  };

  const onPhotos = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    const room = 3 - photos.length;
    setErrors((er) => ({ ...er, photos: files.length > room ? 'You can add up to 3 photos.' : undefined }));
    const next = [];
    for (const file of files.slice(0, room)) {
      try {
        next.push(await resizePhoto(file));
      } catch {
        setErrors((er) => ({ ...er, photos: 'That photo could not be read — try another one.' }));
      }
    }
    if (next.length) setPhotos((list) => [...list, ...next].slice(0, 3));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      toast('Check the highlighted fields', 'error');
      return;
    }
    if (busy) return; // one post per tap
    setBusy(true);
    try {
      const item = await api.listItem({
        title: form.title.trim(),
        category: form.category,
        mode: form.mode,
        wants: form.wants,
        price: form.mode === 'sell' ? Number(form.price) : null,
        condition: form.condition,
        description: form.description.trim(),
        pickupSpot: form.pickupSpot.trim(),
      });
      if (photos.length) await api.addItemPhotos(item.id, photos);
      setListed(photos.length ? { ...item, photos } : item);
      toast('Listed on the campus board 🎉', 'success');
    } catch (err) {
      setErrors({ [err.field || 'form']: err.message });
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  if (listed) {
    return (
      <div className="flex h-full flex-col bg-canvas dark:bg-slate-950">
        <TopBar title="Listing live" onBack={goBack} right={<span />} />
        <div className="flex-1 px-4 pt-8">
          <div className="card animate-pop p-5 text-center">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-emerald-50 text-emerald-500 dark:bg-emerald-500/10">
              <CheckCheck size={30} />
            </span>
            <h2 className="mt-4 text-[19px] font-extrabold tracking-tight text-slate-900 dark:text-white">{listed.title}</h2>
            <p className="mt-1 text-[13px] muted">
              {listed.category} · {listed.modeLabel}
              {listed.mode === 'sell' ? ` · ${rupees(listed.price)}` : listed.mode === 'barter' ? ` · wants ${listed.wants.join(', ')}` : ''}
            </p>
            <div className="mt-4 rounded-2xl bg-slate-100 p-3.5 text-left text-[12.5px] leading-relaxed text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
              {listed.mode === 'free'
                ? 'Anyone can join the waitlist. You decide when to hand it to the person at the front — nothing is sent automatically.'
                : listed.mode === 'barter'
                ? 'You will get an offer with the item they want to swap. Accept it and both emails unlock.'
                : 'Buyers send you a request. Agree the price and the meetup spot before any money moves.'}
            </div>
            <div className="mt-5 flex gap-2">
              <Button variant="outline" full onClick={() => goTab('items', { tab: 'mine' })}>
                My items
              </Button>
              <Button full icon={ArrowRight} onClick={() => push('item', { id: listed.id })}>
                View listing
              </Button>
            </div>
            <Button variant="ghost" size="sm" className="mt-2 w-full" onClick={() => { setListed(null); setPhotos([]); setForm({ ...form, title: '', pickupSpot: '', wants: [], price: '', description: '' }); }}>
              List another one
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-canvas dark:bg-slate-950">
      <TopBar title="List an item" subtitle="Free, barter or sell — it takes 20 seconds" onBack={goBack} right={<span />} />

      <div className="no-bar flex-1 overflow-y-auto px-4 pb-10 pt-3">
        <form onSubmit={submit} className="space-y-4" noValidate>
          {/* live preview tile */}
          <div>
            <SectionHeader title="Preview" subtitle="How students will see it" />
            <div className="card overflow-hidden">
              <div className={`relative grid h-28 place-items-center bg-gradient-to-br ${CATEGORY_ART[form.category]?.gradient || 'from-slate-400/15 to-slate-400/5'}`}>
                {photos[0] ? (
                  <img src={photos[0]} alt="" className="absolute inset-0 h-full w-full object-cover" />
                ) : (
                  <span className="text-slate-700 dark:text-slate-200">
                    <CategoryIcon category={form.category || 'Other'} size={40} />
                  </span>
                )}
                <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg bg-white/70 px-1.5 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-500 backdrop-blur dark:bg-slate-900/70 dark:text-slate-400">
                  <Camera size={11} /> {form.category ? CATEGORY_ART[form.category].icon : 'no photo yet'}
                </span>
                <span className={`absolute left-2.5 top-2.5 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ring-1 ${MODE_STYLE[form.mode].chip}`}>
                  {MODE_STYLE[form.mode].label}
                </span>
              </div>
              <div className="p-3">
                <p className="text-[14.5px] font-bold tracking-tight text-slate-900 dark:text-white">{form.title.trim() || 'Your item title'}</p>
                <p className="mt-0.5 text-[12px] muted">
                  {form.category || 'Category'} ·{' '}
                  {form.mode === 'sell'
                    ? form.price
                      ? rupees(Number(form.price))
                      : '₹ price'
                    : form.mode === 'barter'
                    ? form.wants.length
                      ? `wants: ${form.wants.join(', ')}`
                      : 'wants: …'
                    : 'Free for anyone'}
                </p>
              </div>
            </div>
          </div>

          <Field label="Photos" error={errors.photos} hint="Up to 3 photos — the first one shows on your card">
            <div className="space-y-2">
              {!!photos.length && (
                <div className="grid grid-cols-3 gap-2">
                  {photos.map((src, i) => (
                    <div key={i} className="relative">
                      <img src={src} alt={`Photo ${i + 1}`} className="h-24 w-full rounded-xl object-cover" />
                      <button
                        type="button"
                        aria-label={`Remove photo ${i + 1}`}
                        onClick={() => setPhotos(photos.filter((_, j) => j !== i))}
                        className="absolute right-1 top-1 grid h-11 w-11 place-items-center rounded-full bg-slate-900/65 text-white active:scale-95"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {photos.length < 3 && (
                <input id="li-photos" type="file" accept="image/*" capture="environment" onChange={onPhotos} aria-label="Add photos" className="field" />
              )}
              <p className="text-[11.5px] muted">{photos.length} of 3 photos</p>
            </div>
          </Field>

          <Field label="Title" htmlFor="li-title" error={errors.title} hint="Say exactly what it is, e.g. “Spare scientific calculator”">
            <input
              id="li-title"
              value={form.title}
              onChange={(e) => set('title')(e.target.value)}
              placeholder="Spare scientific calculator"
              aria-invalid={!!errors.title}
              className={`field ${errors.title ? 'field-error' : ''}`}
            />
          </Field>

          <Field label="Category" htmlFor="li-category" error={errors.category}>
            <SelectInput id="li-category" value={form.category} onChange={set('category')} options={CATEGORIES} placeholder="Select" error={errors.category} />
          </Field>

          {/* Condition is a mock-only field: POST /api/items has nowhere to put it,
              so the form does not offer it in real mode — better an absent input
              than one whose answer silently goes nowhere. */}
          {USE_MOCK && (
            <Field label="Condition" htmlFor="li-condition">
              <SelectInput id="li-condition" value={form.condition} onChange={set('condition')} options={CONDITIONS} />
            </Field>
          )}

          <Field label="How do you want to pass it on?" error={errors.mode}>
            <div className="grid grid-cols-3 gap-2">
              {MODES.map((m) => {
                const active = form.mode === m.value;
                return (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => set('mode')(m.value)}
                    aria-pressed={active}
                    className={`flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl border-2 p-2.5 transition active:scale-[.98] ${
                      active
                        ? `${MODE_STYLE[m.value].chip} border-current`
                        : 'border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
                    }`}
                  >
                    <m.icon size={18} />
                    <span className="text-[12.5px] font-extrabold">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </Field>

          {form.mode === 'barter' && (
            <Field label="What do you want in return?" htmlFor="li-wants" error={errors.wants} hint="Type and press Enter — these show on your card">
              <ChipInput id="li-wants" values={form.wants} onChange={set('wants')} placeholder="e.g. Physics notes" tone="accent" max={4} />
            </Field>
          )}

          {form.mode === 'sell' && (
            <Field label="Price (₹)" htmlFor="li-price" error={errors.price} hint="Peer price — most students keep it under ₹500">
              <input
                id="li-price"
                inputMode="numeric"
                value={form.price}
                onChange={(e) => set('price')(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="250"
                aria-invalid={!!errors.price}
                className={`field ${errors.price ? 'field-error' : ''}`}
              />
            </Field>
          )}

          {USE_MOCK ? (
            <Field label="Description" htmlFor="li-desc" hint="Condition, why you are passing it on, where to meet">
              <textarea
                id="li-desc"
                rows={4}
                value={form.description}
                onChange={(e) => set('description')(e.target.value)}
                placeholder="Casio fx-991EX, works perfectly. Pickup at B-block."
                className="field resize-none"
              />
            </Field>
          ) : (
            <p className="rounded-2xl bg-slate-100 px-3.5 py-3 text-[12.5px] leading-snug text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
              This server stores a title, a category, the mode, a price and what you want in return — nothing else. So that is exactly what this
              form asks for: no description box that would quietly throw your words away.
            </p>
          )}

          <Field label="Pickup spot" htmlFor="li-pickup" error={errors.pickupSpot} hint="Where will you hand it over? 40 characters max">
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {PICKUPS.map((spot) => (
                  <button
                    key={spot}
                    type="button"
                    aria-pressed={form.pickupSpot === spot}
                    onClick={() => set('pickupSpot')(spot)}
                    className={`min-h-11 rounded-full px-3 text-[12.5px] font-bold ring-1 transition active:scale-95 ${
                      form.pickupSpot === spot
                        ? 'bg-brand-600 text-white ring-brand-600'
                        : 'bg-white text-slate-600 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700'
                    }`}
                  >
                    {spot}
                  </button>
                ))}
              </div>
              <input
                id="li-pickup"
                value={form.pickupSpot}
                maxLength={40}
                onChange={(e) => set('pickupSpot')(e.target.value)}
                placeholder="Main gate, or type your own spot"
                aria-invalid={!!errors.pickupSpot}
                className={`field ${errors.pickupSpot ? 'field-error' : ''}`}
              />
            </div>
          </Field>

          <Button type="submit" full size="lg" loading={busy} icon={Gift}>
            Post to the campus board
          </Button>
          <p className="text-center text-[12px] leading-snug muted">
            No assignments, practical files, exam papers or team places. Listings that break this are removed.
          </p>
        </form>
      </div>
    </div>
  );
}
