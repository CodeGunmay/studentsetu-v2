import { Link } from 'react-router-dom';

export default function Hero({ title, subtitle, buttonText, buttonTo, image, imageAlt = '' }) {
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 md:py-20">
      <div>
        <h1 className="text-3xl font-extrabold leading-tight text-slate-900 sm:text-5xl">{title}</h1>
        <p className="mt-4 text-base text-slate-600 sm:text-lg">{subtitle}</p>
        {buttonText && (
          <Link
            to={buttonTo}
            className="mt-8 inline-block rounded-xl bg-brand-600 px-6 py-3 font-semibold text-white hover:bg-brand-700"
          >
            {buttonText}
          </Link>
        )}
      </div>
      {image && (
        <div className="flex justify-center">
          <img src={image} alt={imageAlt} className="w-full max-w-xs rounded-3xl border border-slate-200 shadow-xl" />
        </div>
      )}
    </section>
  );
}
