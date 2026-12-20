import {authenticatedHome} from "@/lib/auth/routing";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { RegistrationForm } from "./registration-form";
import { BrandLogo } from "@/components/brand-logo";
import { TRIAL_DURATION_DAYS } from "@/lib/trial/config";

export const metadata: Metadata = { title: "Start free trial" };

const ALLOWED_PRODUCTS = new Set(["SALESPUNCH360", "SALESPUNCH360_ACCOUNT", "SALESPUNCH360_PLUS"] as const);

export default async function RegisterPage({searchParams}:{searchParams:Promise<{product?:string}>}) {
  const authenticated=await getAuthenticatedUser();if(authenticated) redirect(authenticatedHome(authenticated));
  const { product } = await searchParams;
  const initialProduct = (
    product && ALLOWED_PRODUCTS.has(product as "SALESPUNCH360" | "SALESPUNCH360_ACCOUNT" | "SALESPUNCH360_PLUS")
      ? product
      : "SALESPUNCH360"
  ) as "SALESPUNCH360" | "SALESPUNCH360_ACCOUNT" | "SALESPUNCH360_PLUS";
  return (
    <main className="register-shell">
      <header className="register-header">
        <BrandLogo />
        <p>Already have an account? <Link href="/sign-in">Sign in</Link></p>
      </header>
      <section className="register-intro">
        <p className="eyebrow">{TRIAL_DURATION_DAYS}-day free trial</p>
        <h1>Create your company workspace</h1>
        <p className="muted">Choose Field Sales &amp; CRM, Account Management, or Plus. No card required.</p>
      </section>
      <RegistrationForm initialProduct={initialProduct} phoneVerificationEnabled={process.env.PHONE_VERIFICATION_ENABLED === "true"} />
    </main>
  );
}
