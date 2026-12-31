import { Link } from 'react-router-dom';
import { Github, MessageCircle } from 'lucide-react';

const shareText = 'StudentSetu: pass on items and swap skills with GEU students';
const shareLink = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div>
          <p className="font-extrabold text-slate-900">
            Student<span className="text-brand-600">Setu</span>
          </p>
          <p className="mt-2 text-sm text-slate-500">Built by students, not an official Graphic Era app.</p>
          <p className="mt-1 text-sm text-slate-500">© 2027 StudentSetu</p>
        </div>

        <div className="flex flex-col gap-2 text-sm sm:flex-row sm:gap-6">
          <Link to="/how-it-works" className="text-slate-600 hover:text-slate-900">How it works</Link>
          <Link to="/safety" className="text-slate-600 hover:text-slate-900">Safety</Link>
          <Link to="/about" className="text-slate-600 hover:text-slate-900">About</Link>
          <Link to="/app" className="text-slate-600 hover:text-slate-900">Open the app</Link>
        </div>

        <div className="flex gap-3">
          <a
            href={shareLink}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Share StudentSetu on WhatsApp"
            className="rounded-full border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
          >
            <MessageCircle size={20} />
          </a>
          <a
            href="https://github.com/CodeGunmay/studentsetu-v2"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="StudentSetu on GitHub"
            className="rounded-full border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
          >
            <Github size={20} />
          </a>
        </div>
      </div>
    </footer>
  );
}
