import { FormEvent, useEffect, useState } from 'react'
import { supabase } from './supabase'
import { USERNAME_RULE, chatUsername, sessionAlias, usernameProblem } from './chatIdentity'

/** Settings panel: pick an optional public @username for chat, or stay anonymous with a per-login alias.
 * The username is stored in the user's Supabase Auth metadata (no extra table needed).
 */
export function ChatUsernameSettings({ index }: { index: string }) {
  const [username, setUsername] = useState('')
  const [alias, setAlias] = useState('')
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!supabase) return
    let mounted = true
    void supabase.auth.getSession().then(({ data }) => {
      const user = data.session?.user
      if (!mounted || !user) return
      const saved = chatUsername(user)
      setUsername(saved)
      setDraft(saved)
      setAlias(sessionAlias(user))
    })
    return () => { mounted = false }
  }, [])

  const save = async (value: string) => {
    if (!supabase || busy) return
    const cleaned = value.trim().replace(/^@+/, '')
    const problem = cleaned ? usernameProblem(cleaned) : ''
    if (problem) { setNotice(problem); return }
    setBusy(true); setNotice('')
    const { error } = await supabase.auth.updateUser({ data: { chat_username: cleaned || null } })
    setBusy(false)
    if (error) { setNotice(`Could not save: ${error.message}`); return }
    setUsername(cleaned)
    setDraft(cleaned)
    setNotice(cleaned ? `New chat messages will show @${cleaned}.` : `You're anonymous again. New chat messages will show ${alias}.`)
  }

  const submit = (event: FormEvent) => { event.preventDefault(); void save(draft) }

  return (
    <section className="panel settings-section">
      <div className="settings-title">
        <span className="settings-index">{index}</span>
        <div><h2>Chat identity</h2><p>By default you chat anonymously with a random trader alias that changes every time you log in. Add a username if you want people to recognize you.</p></div>
        <span className={username ? 'status-pill verified' : 'status-pill'}>{username ? `@${username}` : 'Anonymous'}</span>
      </div>
      <form className="settings-form" id="chat-username-form" onSubmit={submit}>
        <label>Username (optional)<input value={draft} onChange={event => setDraft(event.target.value)} maxLength={21} autoComplete="off" placeholder={alias ? `Blank = ${alias}` : 'Leave blank to stay anonymous'} /></label>
      </form>
      <div className="settings-actions">
        <p>{notice || (username ? 'Messages you already sent keep the name they were sent with.' : `This login's alias: ${alias || '…'} · ${USERNAME_RULE}`)}</p>
        <div className="button-pair">
          {username && <button className="secondary-button" type="button" disabled={busy} onClick={() => void save('')}>Go anonymous</button>}
          <button className="primary-button compact" type="submit" form="chat-username-form" disabled={busy || draft.trim().replace(/^@+/, '') === username}>{busy ? 'Saving…' : 'Save username'}</button>
        </div>
      </div>
    </section>
  )
}
