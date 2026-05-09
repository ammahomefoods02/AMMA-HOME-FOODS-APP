import { useState } from 'react';
import { ArrowLeft, Send, MapPin, Phone, Mail, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';

export default function Contact() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [form, setForm] = useState({ name: '', email: '', message: '' });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    toast({ title: 'Message sent! 📩', description: "We'll get back to you soon." });
    setForm({ name: '', email: '', message: '' });
  };

  return (
    <div className="min-h-screen bg-background pb-8">
      <div className="gradient-brand px-4 pt-3 pb-4 safe-top flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-1"><ArrowLeft size={22} style={{ color: 'hsl(40 100% 97%)' }} /></button>
        <h1 className="text-lg font-bold" style={{ color: 'hsl(40 100% 97%)' }}>Contact Us</h1>
      </div>

      <div className="px-4 py-4 space-y-3">
        {[
          { icon: MapPin, title: 'Address', text: 'Bellampalli, Mancherial, Telangana' },
          { icon: Mail, title: 'Email', text: 'ammahomefoods02@gmail.com' },
          { icon: Phone, title: 'Phone', text: '+91 6300787801 / 9652023437' },
          { icon: Clock, title: 'Hours', text: 'Mon–Sat: 9 AM – 8 PM' },
        ].map(item => (
          <div key={item.title} className="bg-card rounded-xl p-4 border border-border flex items-start gap-3">
            <item.icon size={18} className="text-accent mt-0.5" />
            <div>
              <p className="text-xs text-muted-foreground">{item.title}</p>
              <p className="text-sm font-medium text-foreground">{item.text}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="px-4">
        <form onSubmit={handleSubmit} className="bg-card rounded-2xl p-5 border border-border space-y-3">
          <h3 className="font-bold text-foreground">Send Message</h3>
          <input className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground text-sm" placeholder="Your name" value={form.name} onChange={e => setForm({...form, name: e.target.value})} required />
          <input type="email" className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground text-sm" placeholder="Email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} required />
          <textarea className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground text-sm resize-none" rows={3} placeholder="Your message" value={form.message} onChange={e => setForm({...form, message: e.target.value})} required />
          <button type="submit" className="w-full gradient-golden text-accent-foreground font-bold py-3 rounded-xl flex items-center justify-center gap-2 active:scale-95 transition-transform">
            <Send size={16} /> Send Message
          </button>
        </form>
      </div>

      <div className="px-4 mt-4">
        <a
          href="https://wa.me/916300787801"
          target="_blank"
          rel="noopener noreferrer"
          className="w-full bg-success text-success-foreground font-bold py-3 rounded-xl flex items-center justify-center gap-2 active:scale-95 transition-transform"
        >
          💬 Chat on WhatsApp
        </a>
      </div>
    </div>
  );
}
