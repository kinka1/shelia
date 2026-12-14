import { Navigate, useNavigate } from 'react-router-dom'
import LoginPage from '@/features/session/LoginPage'
import { useSession } from '@/features/session/SessionProvider'
import { useSetup } from '@/features/setup/SetupProvider'

/** First open: a full page, no rail. A logged-in user goes on to Siapkan or Hari ini. */
export default function Masuk() {
  const { token } = useSession()
  const { stored, update } = useSetup()
  const navigate = useNavigate()
  if (token) return <Navigate to={stored.done ? '/' : '/siapkan'} replace />
  return (
    <div className="grid min-h-screen bg-background md:grid-cols-[minmax(320px,440px)_1fr]">
      <aside className="flex flex-col justify-between gap-6 bg-sidebar p-8 text-sidebar-foreground max-md:hidden">
        <div className="flex items-center gap-3 text-base font-bold text-white"><img src="/phoenix.svg" alt="" className="size-10" />Phoenix</div>
        <div className="flex flex-col gap-3">
          <p className="text-base font-semibold text-white">Absen, log harian dan Logbook dalam satu tempat.</p>
          <p className="text-sm">Phoenix mengirim absen ke Shelia dan log ke MagangHub dari browser Anda, dan mengingatkan kalau ada yang belum.</p>
        </div>
      </aside>
      <main className="grid place-items-center p-6">
        <div className="w-full max-w-sm">
          <LoginPage full onSkip={() => { update({ skips: { ...stored.skips, shelia: true } }); navigate('/siapkan') }} />
        </div>
      </main>
    </div>
  )
}
