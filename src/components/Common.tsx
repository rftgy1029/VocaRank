import { useEffect, useRef, type ReactNode } from 'react'
import { referenceLabel, type Word } from '../domain/words'

export function Badge({ tier }: { tier: number }) {
  return <img className="rank" src={import.meta.env.BASE_URL + 'badges/' + tier + '.svg'} alt="" />
}

export function Mascot() {
  return <img src={import.meta.env.BASE_URL + 'mascot.svg'} alt="" />
}

export function Details({ word }: { word: Word }) {
  return (
    <div className="explain">
      <div>
        <span>뜻</span>
        <span>{word.meaning}</span>
      </div>
      {word.syn && (
        <div>
          <span>유의어</span>
          <span lang="en">{word.syn}</span>
        </div>
      )}
      {word.ant && (
        <div>
          <span>{word.related ? '상대어' : '반의어'}</span>
          <span>{word.ant}</span>
        </div>
      )}
      <div className="sources">
        <span>출처</span>
        <span>{word.refs.map(referenceLabel).join(' · ')}</span>
      </div>
    </div>
  )
}

export function Dialog({
  title,
  children,
  onDismiss,
}: {
  title: string
  children: ReactNode
  onDismiss: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog ref={ref} aria-label={title} onCancel={onDismiss}>
      <h2>{title}</h2>
      {children}
    </dialog>
  )
}

export const fmt = (n: number) => n.toLocaleString('ko-KR')
