import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useId,
	useRef,
	useState,
	type ButtonHTMLAttributes,
	type InputHTMLAttributes,
	type ReactNode,
	type SelectHTMLAttributes,
} from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, CircleAlert, X } from "lucide-react";
import { Link } from "react-router";
import { Mark } from "./loading";

export function Brand({ to = "/" }: { to?: string }) {
	return (
		<Link className="brand" to={to} aria-label="Mavero ana sayfa">
			<Mark />
			<span>mavero.</span>
		</Link>
	);
}

type Toast = { id: number; text: string; bad: boolean };
const ToastContext = createContext<(text: string, bad?: boolean) => void>(() => {});
export const useToast = () => useContext(ToastContext);
export function Toasts({ children }: { children: ReactNode }) {
	const [list, set] = useState<Toast[]>([]);
	const count = useRef(0);
	const push = useCallback((text: string, bad = false) => {
		const id = ++count.current;
		set((l) => [...l.slice(-2), { id, text, bad }]);
		setTimeout(() => set((l) => l.filter((t) => t.id !== id)), bad ? 7000 : 3500);
	}, []);
	return (
		<ToastContext.Provider value={push}>
			{children}
			<div className="toasts" aria-live="polite">
				{list.map((t) => (
					<div key={t.id} className={t.bad ? "bad" : ""}>
						{t.bad ? <CircleAlert size={18} /> : <Check size={18} />}
						{t.text}
						<button type="button" aria-label="Kapat" onClick={() => set((l) => l.filter((x) => x.id !== t.id))}>
							<X size={15} />
						</button>
					</div>
				))}
			</div>
		</ToastContext.Provider>
	);
}
/** Yazma işlemi: başarıda ilgili sorguları yeniler, hatada sunucunun mesajını gösterir. */
export function useAction<I = void, O = unknown>(
	run: (input: I) => Promise<O>,
	options: { done?: string | ((result: O) => string); refresh?: string[]; after?: (result: O, input: I) => void } = {},
) {
	const toast = useToast();
	const client = useQueryClient();
	return useMutation<O, Error, I>({
		mutationFn: run,
		onSuccess: (result, input) => {
			for (const key of options.refresh ?? ["branches"]) client.invalidateQueries({ queryKey: [key] });
			if (options.done) toast(typeof options.done === "string" ? options.done : options.done(result));
			options.after?.(result, input);
		},
		onError: (error) => toast(error.message, true),
	});
}

export function Button({
	tone = "plain",
	busy,
	children,
	className = "",
	...rest
}: { tone?: "plain" | "primary" | "danger" | "quiet"; busy?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
	return (
		<button type="button" {...rest} className={`btn ${tone} ${className}`} disabled={rest.disabled || busy} aria-busy={busy}>
			{children}
		</button>
	);
}
export function Field({ label, hint, ...rest }: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
	const id = useId();
	return (
		<div className="field">
			<label htmlFor={id}>{label}</label>
			<input id={id} {...rest} />
			{hint && <small>{hint}</small>}
		</div>
	);
}
export function Area({ label, ...rest }: { label: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
	const id = useId();
	return (
		<div className="field">
			<label htmlFor={id}>{label}</label>
			<textarea id={id} rows={3} {...rest} />
		</div>
	);
}
export function Select({ label, children, ...rest }: { label: string } & SelectHTMLAttributes<HTMLSelectElement>) {
	const id = useId();
	return (
		<div className="field">
			<label htmlFor={id}>{label}</label>
			<select id={id} {...rest}>
				{children}
			</select>
		</div>
	);
}
export function Toggle({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
	return (
		<label className="toggle">
			<input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
			<i />
			{label}
		</label>
	);
}
export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
	const ref = useRef<HTMLDialogElement>(null);
	const id = useId();
	useEffect(() => {
		const el = ref.current;
		if (el && !el.open) el.showModal();
	}, []);
	return (
		// biome-ignore lint/a11y/useKeyWithClickEvents: Esc, dialog öğesinin iptal olayıyla çalışır
		<dialog
			ref={ref}
			className={wide ? "dialog wide" : "dialog"}
			aria-labelledby={id}
			onCancel={(e) => {
				e.preventDefault();
				onClose();
			}}
			onClick={(e) => e.target === ref.current && onClose()}
		>
			<div>
				<header>
					<h2 id={id}>{title}</h2>
					<button type="button" className="icon" aria-label="Kapat" onClick={onClose}>
						<X size={19} />
					</button>
				</header>
				{children}
			</div>
		</dialog>
	);
}
export function Confirm({ title, text, action, busy, safe, onYes, onClose }: { safe?: boolean; title: string; text: string; action: string; busy?: boolean; onYes: () => void; onClose: () => void }) {
	return (
		<Dialog title={title} onClose={onClose}>
			<p>{text}</p>
			<footer>
				<Button onClick={onClose}>Vazgeç</Button>
				<Button tone={safe ? "primary" : "danger"} busy={busy} onClick={onYes}>
					{action}
				</Button>
			</footer>
		</Dialog>
	);
}
export function Empty({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
	return (
		<div className="empty">
			<Mark />
			<b>{title}</b>
			{text && <p>{text}</p>}
			{children}
		</div>
	);
}
export function PageHead({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
	return (
		<div className="page-head">
			<div>
				<h1>{title}</h1>
				{text && <p>{text}</p>}
			</div>
			<div className="row">{children}</div>
		</div>
	);
}
export const Status = ({ value, label }: { value: string; label: string }) => (
	<span className={`status s-${value}`}>{label}</span>
);
