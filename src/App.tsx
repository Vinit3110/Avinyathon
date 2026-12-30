import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import SubmitProblem from "./pages/SubmitProblem";
import Rules from "./pages/Rules";
import ContactUs from "./pages/ContactUs";
import NotFound from "./pages/NotFound";
import ScrollToTop from "./components/ScrollToTop";
import { lazy, Suspense } from "react";

const Faculty = lazy(() => import("./visits/Faculty"));
const Access = lazy(() => import("./admin/Access"));
const Admin = lazy(() => import("./admin/Admin"));

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/submit" element={<SubmitProblem />} />
          <Route path="/rules" element={<Rules />} />
          <Route path="/contact" element={<ContactUs />} />
          <Route path="/faculty" element={<Suspense><Faculty /></Suspense>} />
          <Route path="/admin/:section?" element={<Suspense fallback={<p role="status">Loading workspace…</p>}><Access /></Suspense>} />
          {import.meta.env.DEV && <Route path="/admin-demo/:section?" element={<Suspense><Admin /></Suspense>} />}
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
