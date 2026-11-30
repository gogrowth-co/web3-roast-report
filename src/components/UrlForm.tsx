
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";
import { trackUrlSubmission } from '@/utils/analytics';
import { isPublicWebUrl } from '@/utils/url';

const ANALYZE_FAILED = "We couldn't analyze this page. Check that the URL is public and try again.";

// A server explanation (e.g. the daily cap) is worth showing as is; the SDK's
// generic transport errors are not.
const serverMessageOf = (error: any): string | undefined =>
  error?.isServerMessage ? error.message : undefined;

const UrlForm = () => {
  const [url, setUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [validationError, setValidationError] = useState('');
  const navigate = useNavigate();

  const validateUrl = (input: string) => isPublicWebUrl(input);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError('');
    
    const trimmedUrl = url.trim();
    
    if (!trimmedUrl) {
      setValidationError("Please enter a URL");
      toast.error("Please enter a URL");
      return;
    }

    if (!validateUrl(trimmedUrl)) {
      setValidationError("Please enter a public website address, like https://yourproject.xyz");
      toast.error("Please enter a public website address, like https://yourproject.xyz");
      return;
    }

    // Track URL submission
    trackUrlSubmission(trimmedUrl);
    
    setIsLoading(true);
    
    try {
      // Generate or retrieve session ID for anonymous users
      let sessionId = localStorage.getItem('roast_session_id');
      if (!sessionId) {
        sessionId = crypto.randomUUID();
        localStorage.setItem('roast_session_id', sessionId);
      }

      // Check if the user is logged in
      const { data: { session } } = await supabase.auth.getSession();
      
      if (session) {
        // Logged in users - use roasts table
        const { data, error } = await supabase
          .from('roasts')
          .insert([
            { 
              url: trimmedUrl,
              status: 'pending',
              user_id: session.user.id
            }
          ])
          .select('id')
          .single();

        if (error) throw error;
        
        toast.success("Analysis started!");
        navigate(`/results/${data.id}`);
      } else {
        // Not logged in - create the anonymous roast server-side, since
        // anonymous_roasts INSERT is locked to service_role (the browser's
        // anon key can't write it directly). analyze-web3 creates the row
        // and returns fast without running the analysis pipeline itself --
        // Results.tsx's useRoastStatus hook triggers the actual analysis
        // once we land there, same as the logged-in path below.
        const { data, error } = await supabase.functions.invoke('analyze-web3', {
          body: { url: trimmedUrl, sessionId },
        });

        if (error) {
          // On a non-2xx response the SDK throws a generic
          // "Edge Function returned a non-2xx status code" and buries the
          // actual message (e.g. the daily-cap explanation) in
          // error.context, a Response we have to read ourselves.
          const context = (error as { context?: Response }).context;
          let serverMessage: string | undefined;
          if (context && typeof context.json === 'function') {
            try {
              const body = await context.json();
              serverMessage = body?.error;
            } catch {
              // context wasn't JSON -- fall through to the generic message
            }
          }
          if (serverMessage) {
            const err = new Error(serverMessage) as Error & { isServerMessage?: boolean };
            err.isServerMessage = true;
            throw err;
          }
          throw new Error(error.message);
        }
        if (!data?.roastId) throw new Error("Didn't get a roast ID back. Please try again.");

        toast.success("Analysis started!");
        navigate(`/results/${data.roastId}`);
      }
      
    } catch (error: any) {
      // Keep the URL in the field so the visitor can fix it and retry.
      const errorMessage = serverMessageOf(error) || ANALYZE_FAILED;
      setValidationError(errorMessage);
      toast.error(errorMessage);
      console.error("Error creating roast:", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="w-full" noValidate>
      <label htmlFor="landing-page-url" className="block text-sm font-medium text-gray-200 mb-2 text-left">
        Landing page URL
      </label>
      <div className="flex flex-col sm:flex-row gap-2">
        <Input
          id="landing-page-url"
          type="url"
          inputMode="url"
          autoComplete="url"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setValidationError(''); // Clear the error when typing
          }}
          placeholder="https://yourproject.com"
          className={`h-12 w-full sm:flex-1 text-base bg-web3-light-gray border-web3-light-gray focus:border-web3-purple focus:ring-web3-purple/50 ${
            validationError ? 'border-red-500' : ''
          }`}
          aria-invalid={!!validationError}
          aria-describedby={validationError ? 'landing-page-url-error' : undefined}
        />
        <Button
          type="submit"
          className="h-12 w-full sm:w-auto px-6 text-base bg-web3-orange hover:bg-web3-orange/90 text-web3-dark font-bold"
          disabled={isLoading}
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              <span>Analyzing your page…</span>
            </>
          ) : (
            "Roast my page"
          )}
        </Button>
      </div>
      {validationError && (
        <p id="landing-page-url-error" role="alert" className="text-sm text-red-400 mt-2 text-left">
          {validationError}
        </p>
      )}
    </form>
  );
};

export default UrlForm;
