
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Privacy from "./pages/Privacy";
import ConsentBar from "@/components/ConsentBar";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { HelmetProvider } from 'react-helmet-async';
import { useSession } from "@/hooks/useSession";
import { useEffect } from "react";
import { trackPageView, captureOppref, trackOaiPageView } from "@/utils/analytics";
import { captureSource } from "@/lib/source";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import NotFound from "./pages/NotFound";
import Results from "./pages/Results";
import SharedRoast from "./pages/SharedRoast";
import OrderComplete from "./pages/OrderComplete";
import ProRoast from "./pages/ProRoast";
import About from "./pages/About";
import Dashboard from "./pages/Dashboard";
import PendingRoastClaimer from "@/components/PendingRoastClaimer";

// Before the router can change the address the visitor landed on.
captureSource();

// Track page views
const RouteChangeTracker = () => {
  const location = useLocation();
  
  useEffect(() => {
    trackPageView(location.pathname + location.search);
    trackOaiPageView(location.pathname);
    captureOppref();
  }, [location]);
  
  return null;
};

const queryClient = new QueryClient();

const App = () => {
  const { session } = useSession();

  return (
    <QueryClientProvider client={queryClient}>
      <HelmetProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <RouteChangeTracker />
            <PendingRoastClaimer />
            <Routes>
              <Route path="/" element={<Index />} />
              <Route 
                path="/auth" 
                element={!session ? <Auth /> : <Navigate to="/" replace />} 
              />
              <Route 
                path="/dashboard" 
                element={session ? <Dashboard /> : <Navigate to="/auth" replace />} 
              />
              <Route 
                path="/results/:id" 
                element={<Results />} 
              />
              <Route path="/share/:shareId" element={<SharedRoast />} />
              <Route 
                path="/order-complete" 
                element={<OrderComplete />} 
              />
              <Route path="/pro/:key" element={<ProRoast />} />
              <Route path="/about" element={<About />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
            <ConsentBar />
          </BrowserRouter>
        </TooltipProvider>
      </HelmetProvider>
    </QueryClientProvider>
  );
};

export default App;
