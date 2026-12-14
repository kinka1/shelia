import { Navigate, Route, Routes } from 'react-router-dom'
import type { ReactNode } from 'react'
import AppShell from '@/components/AppShell'
import { useSession } from '@/features/session/SessionProvider'
import { SetupProvider, useSetup } from '@/features/setup/SetupProvider'
import Absen from '@/pages/Absen'
import Masuk from '@/pages/Masuk'
import Riwayat from '@/pages/Riwayat'
import LogApi from '@/pages/LogApi'
import Siapkan from '@/pages/Siapkan'
import Koneksi from '@/pages/Koneksi'
import UbahAbsen from '@/pages/UbahAbsen'

/** First run only: no Shelia session, Shelia not skipped, setup never finished → the full-page login. */
function Gate({ children }: { children: ReactNode }) {
  const { token } = useSession()
  const { stored } = useSetup()
  if (!token && !stored.done && !stored.skips?.shelia) return <Navigate to="/masuk" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <SetupProvider>
      <Routes>
        <Route path="/masuk" element={<Masuk />} />
        <Route path="*" element={
          <Gate>
            <AppShell>
              <Routes>
                <Route path="/" element={<Absen />} />
                <Route path="/siapkan" element={<Siapkan />} />
                <Route path="/koneksi" element={<Koneksi />} />
                <Route path="/riwayat" element={<Riwayat />} />
                <Route path="/riwayat-shelia" element={<Navigate to="/riwayat" replace />} />
                <Route path="/riwayat-maganghub" element={<Navigate to="/riwayat" replace />} />
                <Route path="/log-api" element={<LogApi />} />
                <Route path="/ubah-absen" element={<UbahAbsen />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </AppShell>
          </Gate>
        } />
      </Routes>
    </SetupProvider>
  )
}
