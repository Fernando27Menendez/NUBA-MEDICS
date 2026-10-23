export function CheckoutSteps({ step }: { step: 1 | 2 | 3 }) {
  return (
    <ol className="checkout-steps" aria-label="Pasos de la reserva">
      {['Tus datos', 'Horario', 'Adelanto'].map((label, index) => (
        <li key={label} aria-current={step === index + 1 ? 'step' : undefined}>
          <span>{index + 1}</span> {label}
        </li>
      ))}
    </ol>
  );
}
