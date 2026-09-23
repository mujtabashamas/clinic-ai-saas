"use client";

import { useEffect } from "react";
import { AlertCircle } from "lucide-react";

export default function ErrorPage({error,reset}:{error:Error&{digest?:string};reset:()=>void}){
  useEffect(()=>{console.error("Page error",{message:error.message,digest:error.digest});},[error]);
  return <main className="flex min-h-screen items-center justify-center bg-slate-50 px-5"><div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600"><AlertCircle size={22}/></span><h1 className="mt-5 text-xl font-semibold text-slate-900">Something went wrong</h1><p className="mt-2 text-sm leading-6 text-slate-600">The page could not be loaded. Try again. If the problem continues, contact support.</p><button type="button" onClick={reset} className="mt-6 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white">Try again</button></div></main>;
}
