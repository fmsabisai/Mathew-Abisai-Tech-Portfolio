import { useState, type FormEvent } from 'react';
import { Check, Copy, Mail, MapPin, Send } from 'lucide-react';
import { PROFILE, UNAM_BRAND } from '../data/portfolio';

const INQUIRY_TOPICS = [
  'Student Module Consultation',
  'Research & Engineering Collaboration',
  'External Examination / Conference',
  'Open-Source & Software Partnership',
];

export function ContactSection() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState(INQUIRY_TOPICS[0]);
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(PROFILE.email);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2200);
    } catch {
      setCopiedEmail(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      setError('Please complete your name, email address, and message before sending.');
      return;
    }
    setError(null);
    setSubmitted(true);
  };

  return (
    <section
      id="contact"
      className="scroll-mt-20 bg-[#F6F6F7]/65 py-16 md:py-24 dark:bg-[#131316]"
    >
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <div className="grid gap-12 lg:grid-cols-12">
          {/* Left Column: UNAM Institutional Office Details */}
          <div className="lg:col-span-5">
            <p className="text-xs font-medium text-[#B8141A] dark:text-[#FEC017]">
              Contact &amp; Academic Correspondence · {UNAM_BRAND.academicYear}
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#1D1D1F] sm:text-3xl dark:text-[#F4F4F5]">
              Get in Touch with Mathew Abisai
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
              Open to 2027 Academic Year student consultations across Digital Literacy, Computing
              Fundamentals, and Computer Programming I &amp; II, as well as engineering research
              collaborations and open-source educational software initiatives.
            </p>

            <div className="mt-8 space-y-5 border-t border-[#E2E2E5] pt-6 text-sm dark:border-[#27272A]">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#E11B22] dark:text-[#FEC017]" />
                <div>
                  <p className="font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
                    {UNAM_BRAND.school}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
                    {UNAM_BRAND.faculty}
                    <br />
                    {UNAM_BRAND.university} · {UNAM_BRAND.campus}
                    <br />
                    {UNAM_BRAND.city}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#E11B22] dark:text-[#FEC017]" />
                <div>
                  <p className="font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">Direct Email</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2.5">
                    <a
                      href={`mailto:${PROFILE.email}`}
                      className="font-mono text-xs text-[#B8141A] hover:underline dark:text-[#FEC017]"
                    >
                      {PROFILE.email}
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyEmail}
                      className="inline-flex h-7 items-center gap-1 rounded border border-[#E2E2E5] bg-white px-2 text-[11px] font-medium text-[#6D6F71] hover:border-[#1D1D1F] hover:text-[#1D1D1F] dark:border-[#27272A] dark:bg-[#161619] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
                    >
                      {copiedEmail ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Clean Inquiry Form */}
          <div className="lg:col-span-7">
            <div className="rounded-lg border border-[#E2E2E5] bg-white p-6 sm:p-8 dark:border-[#27272A] dark:bg-[#161619]">
              {submitted ? (
                <div className="animate-reveal py-8">
                  <div className="h-1 w-12 bg-[#E11B22]" />
                  <h3 className="mt-4 font-display text-xl font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
                    Inquiry prepared for {PROFILE.name}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
                    Thank you, {name}. Your message regarding{' '}
                    <strong className="font-medium text-[#1D1D1F] dark:text-[#F4F4F5]">
                      {topic}
                    </strong>{' '}
                    has been recorded. You can also send it directly via your mail client below.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <a
                      href={`mailto:${PROFILE.email}?subject=${encodeURIComponent(
                        `[UNAM 2027] ${topic} — ${name}`
                      )}&body=${encodeURIComponent(message)}`}
                      className="inline-flex h-10 items-center gap-2 rounded-md bg-[#E11B22] px-4 text-xs font-semibold text-white hover:bg-[#B8141A]"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      Open in Mail Client
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setSubmitted(false);
                        setName('');
                        setEmail('');
                        setMessage('');
                      }}
                      className="inline-flex h-10 items-center rounded-md border border-[#E2E2E5] px-4 text-xs font-medium text-[#1D1D1F] hover:border-[#1D1D1F] dark:border-[#27272A] dark:text-[#F4F4F5]"
                    >
                      Send another inquiry
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="contact-name"
                        className="block text-xs font-medium text-[#1D1D1F] dark:text-[#E4E4E7]"
                      >
                        Full Name
                      </label>
                      <input
                        id="contact-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Dr. / Mr. / Ms. Name"
                        className="mt-1.5 h-11 w-full rounded-md border border-[#E2E2E5] bg-white px-3.5 text-sm text-[#1D1D1F] placeholder:text-[#6D6F71]/70 focus:border-[#E11B22] focus:outline-none dark:border-[#27272A] dark:bg-[#0D0D0F] dark:text-[#F4F4F5] dark:focus:border-[#FEC017]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="contact-email"
                        className="block text-xs font-medium text-[#1D1D1F] dark:text-[#E4E4E7]"
                      >
                        Email Address
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@unam.na"
                        className="mt-1.5 h-11 w-full rounded-md border border-[#E2E2E5] bg-white px-3.5 text-sm text-[#1D1D1F] placeholder:text-[#6D6F71]/70 focus:border-[#E11B22] focus:outline-none dark:border-[#27272A] dark:bg-[#0D0D0F] dark:text-[#F4F4F5] dark:focus:border-[#FEC017]"
                      />
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-[#1D1D1F] dark:text-[#E4E4E7]">
                      Inquiry Subject
                    </span>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {INQUIRY_TOPICS.map((item) => {
                        const active = topic === item;
                        return (
                          <button
                            key={item}
                            type="button"
                            onClick={() => setTopic(item)}
                            className={`min-h-[36px] rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                              active
                                ? 'border-[#E11B22] bg-[#E11B22] text-white'
                                : 'border-[#E2E2E5] bg-[#F6F6F7] text-[#1D1D1F] hover:border-[#6D6F71] dark:border-[#27272A] dark:bg-[#0D0D0F] dark:text-[#E4E4E7]'
                            }`}
                          >
                            {item}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="contact-message"
                      className="block text-xs font-medium text-[#1D1D1F] dark:text-[#E4E4E7]"
                    >
                      Message
                    </label>
                    <textarea
                      id="contact-message"
                      rows={4}
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Include module code, student number (if applicable), or collaboration details..."
                      className="mt-1.5 w-full rounded-md border border-[#E2E2E5] bg-white p-3.5 text-sm text-[#1D1D1F] placeholder:text-[#6D6F71]/70 focus:border-[#E11B22] focus:outline-none dark:border-[#27272A] dark:bg-[#0D0D0F] dark:text-[#F4F4F5] dark:focus:border-[#FEC017]"
                    />
                  </div>

                  {error && (
                    <p role="alert" className="text-xs font-medium text-[#B8141A] dark:text-[#FCA5A5]">
                      {error}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                    <p className="text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
                      {UNAM_BRAND.school} · {UNAM_BRAND.city}
                    </p>
                    <button
                      type="submit"
                      className="inline-flex h-11 items-center gap-2 rounded-md bg-[#E11B22] px-5 text-sm font-medium text-white transition-colors hover:bg-[#B8141A] whitespace-nowrap"
                    >
                      <Send className="h-4 w-4" />
                      Send Inquiry
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
