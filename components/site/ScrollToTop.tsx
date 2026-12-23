'use client'

import { useEffect, useState } from 'react'
import { FiArrowUp } from 'react-icons/fi'

/** Walks you back to the start of the trail. */
export default function ScrollToTop() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > window.innerHeight * 0.8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <button
      type="button"
      aria-label="Scroll to top"
      onClick={() => window.scrollTo({ top: 0 })}
      className={`fixed bottom-5 right-5 z-30 grid h-12 w-12 place-items-center rounded-full bg-sheet text-pine shadow-lg transition duration-300 hover:bg-fire ${visible ? '' : 'invisible translate-y-4 opacity-0'}`}
    >
      <FiArrowUp size={20} />
    </button>
  )
}
