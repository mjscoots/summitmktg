import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAgreementGate } from '@/hooks/useAgreementGate';
import { useAuth } from '@/hooks/useAuth';
import { AppLayout } from '@/components/layout/AppLayout';
import { Markdown } from '@/components/portal/Markdown';
import { Button } from '@/components/ui/button';
import { ContractSignForm } from '@/components/contracts/ContractSignForm';

export default function AgreementPage() {
  const gate = useAgreementGate();
  const { isViewingAs, refreshProfile } = useAuth();
  const navigate = useNavigate();

  async function signed() {
    await gate.refresh();
    await refreshProfile();
    navigate('/app', { replace: true });
  }

  return (
    <AppLayout>
      <main className="mx-auto max-w-3xl space-y-6 px-5 py-8">
        {gate.isLoading ? <Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Loading paperwork" /> : gate.error ? (
          <div className="space-y-4"><p>{gate.error}</p><Button onClick={() => void gate.refresh()}>Try again</Button></div>
        ) : !gate.version ? (
          <div className="space-y-4"><h1 className="text-2xl font-semibold">Nothing to sign right now.</h1><Button asChild><Link to="/app">Back to Home</Link></Button></div>
        ) : gate.accepted ? (
          <div key={gate.version.id} className="space-y-6">
            <h1 className="text-2xl font-semibold">{gate.version.title}</h1>
            <Markdown source={gate.version.body_md} />
            <Button asChild><Link to="/app">Back to Home</Link></Button>
          </div>
        ) : (
          <div key={gate.version.id} className="space-y-5 rounded-2xl border border-white/[0.08] bg-[#0A0A0A] p-4 sm:p-6">
            <h1 className="text-2xl font-semibold text-white">Sign your contract</h1>
            <ContractSignForm version={gate.version} onSigned={signed} disabled={isViewingAs} />
          </div>
        )}
      </main>
    </AppLayout>
  );
}
