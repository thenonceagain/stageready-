import './LandingPage.css'

type Props = { onSignIn: () => void; onRegister: () => void; onPrivacy: () => void }
const features = [
  ['01', 'Build your repertoire', 'Organize songs with keys, chords, tuning, capo positions and notes. Know which songs are ready for the stage.'],
  ['02', 'Plan the performance', 'Arrange setlists, check their duration and keep your next song within reach during a live performance.'],
  ['03', 'Make practice count', 'Track practice sessions and monitor which songs need your attention.'],
  ['04', 'Stay in tune', 'Tune your guitar using your device microphone. Choose chromatic mode or a guitar tuning preset.'],
  ['05', 'Keep a performance journal', 'Record gigs, locations, playing time and earnings to see your progress over time.'],
  ['06', 'Your music stays yours', 'Keep your records in your own account, export them as JSON or delete your account when you choose.'],
]
export default function LandingPage({ onSignIn, onRegister, onPrivacy }: Props) {
  return <main className="sr-landing">
    <header className="sr-nav">
      <div className="sr-wordmark"><span aria-hidden="true">♫</span> StageReady</div>
      <div className="sr-actions"><button onClick={onSignIn}>Sign in</button><button className="sr-primary" onClick={onRegister}>Get started</button></div>
    </header>
    <section className="sr-hero">
      <div>
        <p className="sr-eyebrow">YOUR MUSIC. YOUR STAGE.</p>
        <h1>Practice.<br/>Prepare.<br/><span>Perform.</span></h1>
        <p className="sr-lead">One workspace for the songs you love, the sets you build and the performances you remember.</p>
        <div className="sr-actions"><button className="sr-primary" onClick={onRegister}>Create your account</button><a href="#features">Explore features ↓</a></div>
        <p className="sr-small">Built for solo musicians, buskers and bands.</p>
      </div>
      <div className="sr-demo" aria-hidden="true">
        <div className="sr-demo-head"><span>YOUR NEXT SET</span><span>DEMO</span></div>
        <h2>Saturday street set</h2>
        <div className="sr-demo-stats"><div><strong>12</strong><small>Songs</small></div><div><strong>48m</strong><small>Set duration</small></div><div><strong>10</strong><small>Ready</small></div></div>
        {['Psycho Killer', 'Heaven', 'Free Fallin’', 'Dreams'].map((name,i) => <div className="sr-demo-song" key={name}><span>0{i+1}</span><b>{name}</b><span className="sr-ready">Ready</span></div>)}
        <div className="sr-demo-bottom">SETLIST PREVIEW · SAMPLE DATA</div>
      </div>
    </section>
    <section className="sr-features" id="features">
      <p className="sr-eyebrow">THE MUSICIAN’S TOOLKIT</p>
      <h2>From rehearsal to the last note.</h2>
      <div className="sr-feature-grid">{features.map(([number,title,description]) => <article key={number}><span>{number}</span><h3>{title}</h3><p>{description}</p></article>)}</div>
    </section>
    <section className="sr-cta"><h2>Ready for your next performance?</h2><button className="sr-primary" onClick={onRegister}>Get StageReady</button></section>
    <footer className="sr-footer"><span>StageReady · v1.0 RC3 · Preview</span><button onClick={onPrivacy}>Privacy notice</button></footer>
  </main>
}
