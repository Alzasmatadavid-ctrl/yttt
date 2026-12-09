import '../../styles/dialogs.css';
import { useStore } from '../../state/store';
import { UnitsDialog } from './UnitsDialog';
import { HelpDialog } from './HelpDialog';
import { Calc3DDialog } from './Calc3DDialog';
import { AnthroDialog } from './AnthroDialog';
import { CompareDialog } from './CompareDialog';
import { ConfirmDialog } from './ConfirmDialog';
import { CopyDialog } from './CopyDialog';
import { Toasts } from './Toasts';

/** Renderiza el diálogo abierto (excepto «library»), la confirmación, la copia y los avisos. */
export function Dialogs() {
  const dialog = useStore((s) => s.dialog);
  const confirm = useStore((s) => s.confirm);
  const copy = useStore((s) => s.copy);
  return (
    <>
      {dialog === 'units' && <UnitsDialog />}
      {dialog === 'help' && <HelpDialog />}
      {dialog === 'calc3d' && <Calc3DDialog />}
      {dialog === 'anthro' && <AnthroDialog />}
      {dialog === 'compare' && <CompareDialog />}
      {confirm && <ConfirmDialog />}
      {copy && <CopyDialog />}
      <Toasts />
    </>
  );
}
