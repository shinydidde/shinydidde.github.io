'use client'

import { useState } from 'react'
import { FiCheck, FiCopy } from 'react-icons/fi'
import { FaGithub, FaInstagram, FaLinkedinIn, FaXTwitter } from 'react-icons/fa6'
import type { FooterData } from '@/lib/firestoreService'

/** Night at the campfire: type sits straight on the dark sky, everyone else sits round the fire below. */
export default function Contact({ data, d }: { data: FooterData; d: number }) {
  const [copied, setCopied] = useState(false)
  const { contact, social, copy } = data

  const socials = [
    { href: social.github,    label: 'GitHub',    icon: FaGithub },
    { href: social.linkedin,  label: 'LinkedIn',  icon: FaLinkedinIn },
    { href: social.twitter,   label: 'X',         icon: FaXTwitter },
    { href: social.instagram, label: 'Instagram', icon: FaInstagram },
  ].filter(s => s.href)

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(contact.email)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      window.location.href = `mailto:${contact.email}`
    }
  }

  return (
    <footer id="contact" className="bg-gradient-to-t from-[#0b1233]/90 via-transparent via-[16svh] to-transparent pt-[70svh] text-white">
      <div data-d={d} data-side={0} className="mx-auto flex min-h-[100svh] w-full max-w-[88rem] flex-col px-4 pb-6 pt-28 text-center sm:px-8">
        <h2 className="title !text-[clamp(3.2rem,9vw,8rem)]">{copy.headingNormal || "Let's connect"}</h2>
        {copy.bioNormal && <p className="mx-auto mt-4 max-w-[46ch] text-lg sm:text-xl">{copy.bioNormal}</p>}

        {contact.email && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <a href={`mailto:${contact.email}`} className="rounded-full bg-fire px-6 py-3.5 text-lg font-bold text-pine transition-colors hover:bg-white">
              {contact.email}
            </a>
            <button type="button" onClick={copyEmail} aria-label="Copy email address" className="grid h-14 w-14 place-items-center rounded-full bg-white/15 transition-colors hover:bg-white/30">
              {copied ? <FiCheck size={20} /> : <FiCopy size={19} />}
            </button>
            <span role="status" className="sr-only">{copied ? 'Email copied' : ''}</span>
          </div>
        )}

        <ul className="mt-5 flex justify-center gap-2">
          {socials.map(({ href, label, icon: Icon }) => (
            <li key={label}>
              <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="grid h-12 w-12 place-items-center rounded-full bg-white/15 transition-colors hover:bg-white hover:text-pine">
                <Icon size={19} />
              </a>
            </li>
          ))}
        </ul>

        <div className="mt-auto pr-14 pt-[24svh] text-left">
          {contact.location && <p>{contact.location}</p>}
          <p className="max-w-[60ch]">This whole walk is drawn live in your browser with Next.js, React Three Fiber and custom shaders.</p>
          <p className="max-w-[60ch]">{(copy.copyrightNormal || '© {year}').replace('{year}', String(new Date().getFullYear()))}</p>
        </div>
      </div>
    </footer>
  )
}
