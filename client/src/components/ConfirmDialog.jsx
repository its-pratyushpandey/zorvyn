import { Button } from './Button'
import { Modal } from './Modal'

export function ConfirmDialog({
	open,
	title,
	description,
	confirmText = 'Confirm',
	confirmVariant = 'danger',
	isConfirming,
	onConfirm,
	onClose,
}) {
	return (
		<Modal open={open} title={title} onClose={onClose}>
			<div className="space-y-4">
				{description ? <div className="text-sm text-slate-700 dark:text-slate-300">{description}</div> : null}

				<div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
					<Button type="button" variant="ghost" className="w-full sm:w-auto" onClick={onClose} disabled={isConfirming}>
						Cancel
					</Button>
					<Button type="button" variant={confirmVariant} className="w-full sm:w-auto" onClick={onConfirm} disabled={isConfirming}>
						{isConfirming ? 'Working…' : confirmText}
					</Button>
				</div>
			</div>
		</Modal>
	)
}

