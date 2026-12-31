import { Link } from 'react-router-dom';

// image: a picture URL, icon: a small React element; both are optional
export default function Card({ title, description, image, icon, action }) {
  return (
    <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      {image && <img src={image} alt="" className="mb-4 h-40 w-full rounded-xl object-cover" />}
      {icon && (
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
          {icon}
        </div>
      )}
      <h3 className="text-lg font-bold text-slate-900">{title}</h3>
      <p className="mt-2 flex-1 text-sm text-slate-600">{description}</p>
      {action && (
        <Link to={action.to} className="mt-4 text-sm font-semibold text-brand-700 hover:underline">
          {action.label} →
        </Link>
      )}
    </div>
  );
}
