import { redirect } from "next/navigation";

// Checkout is part of the cart page now (delivery, payment and "Pay now" in one place).
export default function Checkout() { redirect("/cart"); }
