"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { signIn, AuthAccessError } from "@/lib/auth";

type MessageType = "success" | "error" | null;

const LOGIN_ERROR_MESSAGE = "Accesso non riuscito. Riprova.";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<MessageType>(null);

  useEffect(() => {
    const notice = sessionStorage.getItem("login_notice");
    if (notice) {
      showMsg(notice, "error");
      sessionStorage.removeItem("login_notice");
    }
  }, []);

  function showMsg(text: string, type: MessageType) {
    setMessage(text);
    setMessageType(type);
  }

  async function handleLogin() {
    try {
      setLoading(true);
      setMessage("");
      setMessageType(null);

      await signIn(email, password);

      showMsg("Accesso riuscito. Reindirizzamento in corso...", "success");
      router.push("/");
    } catch (err) {
      if (err instanceof AuthAccessError) {
        showMsg(err.message, "error");
      } else {
        showMsg(LOGIN_ERROR_MESSAGE, "error");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <main className="login-page">
        <div className="ambient ambient-one" />
        <div className="ambient ambient-two" />

        <section className="login-shell">
          <div className="product-panel">
            <div className="brand-row">
              <div className="brand-mark">ST</div>

              <div>
                <div className="brand-title">Safety Trader</div>
                <div className="brand-subtitle">D.Lgs. 81/2008</div>
              </div>
            </div>

            <div className="eyebrow">Gestione della sicurezza nei cantieri</div>

            <h1>La sicurezza dei cantieri in un unico spazio.</h1>

            <p className="lead">
              La piattaforma per gestire la sicurezza nei cantieri: verifica dei
              documenti e dei POS, maestranze, sopralluoghi e verbali di
              coordinamento.
            </p>

            <div className="feature-list">
              <div className="feature-card">
                <span>01</span>
                <div>
                  <strong>Cantieri e imprese</strong>
                  <p>Organizza cantieri, imprese coinvolte e ruoli operativi.</p>
                </div>
              </div>

              <div className="feature-card">
                <span>02</span>
                <div>
                  <strong>Documenti e verifica dei POS</strong>
                  <p>Controlla allegati, completezza e POS, anche rispetto al PSC.</p>
                </div>
              </div>

              <div className="feature-card">
                <span>03</span>
                <div>
                  <strong>Maestranze e scadenze</strong>
                  <p>Tieni sotto controllo idoneità, formazione e abilitazioni.</p>
                </div>
              </div>

              <div className="feature-card">
                <span>04</span>
                <div>
                  <strong>Sopralluoghi e verbali</strong>
                  <p>Domande per lavorazione, foto, rilievi, firme e PDF.</p>
                </div>
              </div>
            </div>

            <p className="legal-note">
              Safety Trader è uno strumento di supporto alla gestione della
              sicurezza. Non sostituisce valutazioni professionali, verifiche
              normative o responsabilità previste dal D.Lgs. 81/2008.
            </p>
          </div>

          <div className="auth-panel">
            <div className="auth-card">
              <div className="mobile-logo">ST</div>

              <h2>Accedi al tuo account</h2>
              <p className="auth-subtitle">
                Inserisci le credenziali per continuare nella tua area di lavoro.
              </p>

              {message && (
                <div
                  className={
                    messageType === "error"
                      ? "message message-error"
                      : "message message-success"
                  }
                >
                  {message}
                </div>
              )}

              <div className="form-group">
                <label htmlFor="email">Email</label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="nome@azienda.it"
                  autoComplete="email"
                />
              </div>

              <div className="form-group">
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !loading) {
                      handleLogin();
                    }
                  }}
                />
              </div>

              <p className="forgot-link-wrap">
                <Link href="/forgot-password" className="auth-text-link">
                  Password dimenticata?
                </Link>
              </p>

              <div className="actions">
                <button
                  type="button"
                  className="primary-btn"
                  onClick={handleLogin}
                  disabled={loading}
                >
                  {loading ? "Operazione in corso..." : "Accedi"}
                </button>
              </div>

              <p className="authorized-note">
                Accesso riservato agli utenti autorizzati.
              </p>

              <div className="auth-links">
                <Link href="/signup" className="auth-text-link">
                  Richiedi accesso / Registrati
                </Link>
                <Link href="/privacy" className="auth-text-link">
                  Privacy e note legali
                </Link>
              </div>
            </div>

            <p className="security-note">
              I dati sono protetti tramite autenticazione Supabase e policy RLS.
            </p>
          </div>
        </section>
      </main>

      <style jsx>{`
        .login-page {
          position: relative;
          min-height: 100svh;
          height: 100svh;
          overflow: hidden;
          background:
            radial-gradient(circle at top left, rgba(37, 99, 235, 0.24), transparent 32rem),
            radial-gradient(circle at bottom right, rgba(14, 165, 233, 0.16), transparent 34rem),
            linear-gradient(135deg, #020617 0%, #0f172a 48%, #111827 100%);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px 20px;
          color: #0f172a;
          box-sizing: border-box;
        }

        .ambient {
          position: absolute;
          border-radius: 999px;
          filter: blur(70px);
          opacity: 0.65;
          pointer-events: none;
        }

        .ambient-one {
          width: 360px;
          height: 360px;
          top: -120px;
          left: -80px;
          background: rgba(59, 130, 246, 0.45);
        }

        .ambient-two {
          width: 420px;
          height: 420px;
          right: -120px;
          bottom: -140px;
          background: rgba(34, 211, 238, 0.18);
        }

        .login-shell {
          position: relative;
          z-index: 1;
          width: min(1120px, 100%);
          height: min(760px, calc(100svh - 48px));
          max-height: calc(100svh - 48px);
          display: grid;
          grid-template-columns: 1.08fr 0.92fr;
          overflow: hidden;
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 32px;
          background: #ffffff;
          box-shadow: 0 30px 90px rgba(2, 6, 23, 0.45);
        }

        .product-panel {
          position: relative;
          padding: 34px 36px 32px;
          min-height: 0;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          background:
            radial-gradient(circle at 15% 10%, rgba(96, 165, 250, 0.28), transparent 24rem),
            radial-gradient(circle at 90% 80%, rgba(34, 211, 238, 0.16), transparent 22rem),
            #0f172a;
          color: #ffffff;
        }

        .brand-row {
          display: flex;
          align-items: center;
          gap: 16px;
          margin-bottom: 22px;
          flex-shrink: 0;
        }

        .brand-mark,
        .mobile-logo {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 56px;
          height: 56px;
          border-radius: 18px;
          background: #ffffff;
          color: #0f172a;
          font-weight: 900;
          font-size: 18px;
          letter-spacing: -0.03em;
          box-shadow: 0 18px 45px rgba(0, 0, 0, 0.22);
        }

        .brand-title {
          font-size: 24px;
          font-weight: 800;
          letter-spacing: -0.03em;
        }

        .brand-subtitle {
          margin-top: 3px;
          font-size: 13px;
          font-weight: 700;
          color: #bfdbfe;
        }

        .eyebrow {
          display: inline-flex;
          align-items: center;
          margin-bottom: 14px;
          padding: 7px 11px;
          flex-shrink: 0;
          border: 1px solid rgba(147, 197, 253, 0.22);
          border-radius: 999px;
          background: rgba(59, 130, 246, 0.12);
          color: #dbeafe;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.16em;
          text-transform: uppercase;
        }

        h1 {
          max-width: 680px;
          margin: 0;
          font-size: clamp(28px, 3.2vw, 40px);
          line-height: 1.05;
          letter-spacing: -0.05em;
          font-weight: 900;
          flex-shrink: 0;
        }

        .lead {
          max-width: 610px;
          margin: 12px 0 0;
          color: #cbd5e1;
          font-size: 14px;
          line-height: 1.5;
          flex-shrink: 0;
        }

        .feature-list {
          display: grid;
          gap: 8px;
          margin-top: 18px;
          flex: 1;
          min-height: 0;
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }

        .feature-card {
          display: flex;
          gap: 12px;
          padding: 11px 12px;
          border: 1px solid rgba(255, 255, 255, 0.11);
          border-radius: 22px;
          background: rgba(255, 255, 255, 0.075);
          backdrop-filter: blur(12px);
        }

        .feature-card span {
          display: flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 auto;
          width: 34px;
          height: 34px;
          border-radius: 12px;
          background: rgba(96, 165, 250, 0.18);
          color: #bfdbfe;
          font-size: 13px;
          font-weight: 900;
        }

        .feature-card strong {
          display: block;
          color: #ffffff;
          font-size: 14px;
          font-weight: 800;
        }

        .feature-card p {
          margin: 4px 0 0;
          color: #cbd5e1;
          font-size: 12px;
          line-height: 1.45;
        }

        .legal-note {
          max-width: 640px;
          margin: 12px 0 0;
          color: #94a3b8;
          font-size: 10.5px;
          line-height: 1.45;
          flex-shrink: 0;
        }

        .auth-panel {
          display: flex;
          flex-direction: column;
          justify-content: center;
          padding: 40px;
          min-height: 0;
          overflow: hidden;
          background:
            linear-gradient(180deg, rgba(248, 250, 252, 1), rgba(241, 245, 249, 1));
        }

        .auth-card {
          width: 100%;
          max-width: 430px;
          margin: 0 auto;
          padding: 30px;
          border: 1px solid #e2e8f0;
          border-radius: 28px;
          background: #ffffff;
          box-shadow: 0 24px 60px rgba(15, 23, 42, 0.13);
          max-height: calc(100svh - 80px);
          overflow-y: auto;
        }

        .mobile-logo {
          display: none;
          margin-bottom: 22px;
          background: #0f172a;
          color: #ffffff;
        }

        h2 {
          margin: 0;
          color: #020617;
          font-size: 28px;
          line-height: 1.08;
          font-weight: 900;
          letter-spacing: -0.045em;
        }

        .auth-subtitle {
          margin: 8px 0 20px;
          color: #64748b;
          font-size: 12px;
          line-height: 1.45;
        }

        .message {
          margin-bottom: 16px;
          padding: 11px 13px;
          border-radius: 16px;
          font-size: 13px;
          line-height: 1.5;
          font-weight: 600;
        }

        .message-error {
          border: 1px solid #fecaca;
          background: #fef2f2;
          color: #b91c1c;
        }

        .message-success {
          border: 1px solid #bbf7d0;
          background: #f0fdf4;
          color: #15803d;
        }

        .forgot-link-wrap {
          margin: 6px 0 2px;
          text-align: right;
        }

        .auth-text-link {
          color: #2563eb;
          font-size: 12px;
          line-height: 1.45;
          font-weight: 700;
          text-decoration: underline;
          text-underline-offset: 3px;
          transition: color 0.18s ease;
        }

        .auth-text-link:hover {
          color: #1d4ed8;
        }

        .form-group {
          margin-top: 12px;
        }

        .form-group label {
          display: block;
          margin-bottom: 6px;
          color: #334155;
          font-size: 13px;
          font-weight: 800;
        }

        .form-group input {
          width: 100%;
          height: 48px;
          box-sizing: border-box;
          border: 1px solid #dbe3ef;
          border-radius: 16px;
          background: #ffffff;
          padding: 0 15px;
          color: #0f172a;
          font-size: 14px;
          outline: none;
          transition: border-color 0.18s ease, box-shadow 0.18s ease;
        }

        .form-group input::placeholder {
          color: #94a3b8;
        }

        .form-group input:focus {
          border-color: #2563eb;
          box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.11);
        }

        .actions {
          display: grid;
          gap: 10px;
          margin-top: 18px;
        }

        .primary-btn {
          height: 48px;
          border-radius: 16px;
          border: 0;
          font-size: 14px;
          font-weight: 900;
          cursor: pointer;
          transition: transform 0.18s ease, box-shadow 0.18s ease,
            background 0.18s ease;
          background: #2563eb;
          color: #ffffff;
          box-shadow: 0 14px 30px rgba(37, 99, 235, 0.24);
        }

        .primary-btn:hover {
          background: #1d4ed8;
          transform: translateY(-1px);
          box-shadow: 0 18px 38px rgba(37, 99, 235, 0.28);
        }

        .primary-btn:disabled {
          cursor: not-allowed;
          opacity: 0.6;
          transform: none;
          box-shadow: none;
        }

        .authorized-note {
          margin: 14px 0 0;
          text-align: center;
          color: #64748b;
          font-size: 12px;
          line-height: 1.45;
        }

        .auth-links {
          display: flex;
          justify-content: center;
          flex-wrap: wrap;
          gap: 12px 18px;
          margin-top: 14px;
        }

        .security-note {
          max-width: 430px;
          margin: 16px auto 0;
          color: #64748b;
          text-align: center;
          font-size: 11px;
          line-height: 1.5;
          flex-shrink: 0;
        }

        @media (max-height: 820px) {
          .login-page {
            padding: 16px 18px;
          }

          .login-shell {
            height: min(700px, calc(100svh - 32px));
            max-height: calc(100svh - 32px);
          }

          .product-panel,
          .auth-panel {
            padding: 32px;
          }

          .brand-row {
            margin-bottom: 22px;
          }

          h1 {
            font-size: clamp(30px, 3.8vw, 44px);
          }

          .lead {
            margin-top: 12px;
            font-size: 14px;
          }

          .feature-list {
            margin-top: 20px;
            gap: 8px;
          }

          .feature-card {
            padding: 12px;
          }

          .legal-note {
            margin-top: 12px;
            font-size: 10px;
            line-height: 1.4;
          }

          .auth-card {
            padding: 26px;
          }

          h2 {
            font-size: 26px;
          }

          .auth-subtitle {
            margin-bottom: 16px;
          }
        }

        @media (max-height: 700px) {
          .product-panel {
            padding: 28px 30px 26px;
          }

          .brand-row {
            margin-bottom: 16px;
          }

          h1 {
            font-size: clamp(26px, 3vw, 36px);
          }

          .feature-list {
            margin-top: 14px;
            gap: 6px;
          }

          .feature-card {
            padding: 9px 10px;
          }

          .legal-note {
            margin-top: 10px;
            font-size: 10px;
          }
        }

        @media (max-width: 980px) {
          .login-page {
            height: auto;
            min-height: 100svh;
            overflow: auto;
            padding: 28px 16px;
          }

          .login-shell {
            grid-template-columns: 1fr;
            border-radius: 28px;
            height: auto;
            max-height: none;
          }

          .product-panel {
            padding: 34px;
          }

          .brand-row {
            margin-bottom: 32px;
          }

          .feature-list {
            margin-top: 30px;
          }

          .auth-panel {
            padding: 34px;
          }

          .auth-card {
            max-width: 100%;
          }
        }

        @media (max-width: 560px) {
          .login-page {
            height: auto;
            min-height: 100svh;
            overflow: auto;
          }

          .product-panel {
            display: none;
          }

          .auth-panel {
            min-height: 100svh;
            padding: 26px 18px;
          }

          .login-shell {
            width: 100%;
            border-radius: 24px;
            height: auto;
            max-height: none;
          }

          .auth-card {
            padding: 26px;
            border-radius: 24px;
          }

          .mobile-logo {
            display: flex;
          }

          h2 {
            font-size: 26px;
          }
        }
      `}</style>
    </>
  );
}
