
import React from 'react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { HelpCircle } from "lucide-react";

const FaqSection = () => {
  const faqs = [
    {
      question: "What makes Web3 ROAST different from general UX tools?",
      answer: "Web3 ROAST was built specifically for blockchain and Web3 projects. Our analysis focuses on the unique challenges of explaining complex decentralized technologies, properly displaying trust signals for crypto projects, and optimizing for Web3 user journeys like wallet connections."
    },
    {
      question: "How accurate is the AI analysis?",
      answer: "It reads your page's copy and a screenshot and scores each section against what makes Web3 landing pages convert. It is quick at spotting the common problems. It does not know your audience or your numbers, and that is what the Expert Video Roast adds."
    },
    {
      question: "What do I receive with the free analysis?",
      answer: "In about 30 seconds you get an overall score, a score for six sections (hero, trust, messaging, CTA, visual flow and Web3 relevance), the main problem in each section and a quick win for each. Add your email and the full report unlocks: the full diagnosis, every fix ranked by impact and a rewritten headline."
    },
    {
      question: "Who performs the expert video roasts?",
      answer: "I do. I record every Expert Video Roast myself: I go through your page on screen, call out what is losing visitors and rank the fixes by impact."
    },
    {
      question: "How long does the expert video roast take?",
      answer: "Expert video roasts are delivered within 48 hours of submission. The video itself is approximately 20 minutes long and comes with written recommendations you can share with your team."
    },
    {
      question: "Is my project information kept confidential?",
      answer: "Absolutely. We understand many Web3 projects are in stealth or private beta phases. All submissions are kept strictly confidential and are never shared publicly without your explicit permission."
    }
  ];

  return (
    <section id="faq" className="section-container">
      <div className="text-center mb-12">
        <h2 className="section-heading">Frequently Asked <span className="gradient-text">Questions</span></h2>
        <p className="text-gray-300 max-w-2xl mx-auto">
          Everything you need to know about our Web3 landing page analysis service
        </p>
      </div>
      
      <div className="max-w-3xl mx-auto">
        <Accordion type="single" collapsible className="space-y-4">
          {faqs.map((faq, i) => (
            <AccordionItem key={i} value={`item-${i}`} className="bg-web3-gray border-none rounded-lg overflow-hidden">
              <AccordionTrigger className="px-6 py-4 text-left font-medium hover:bg-web3-gray/70">
                <div className="flex items-center">
                  <HelpCircle className="h-5 w-5 text-web3-purple mr-3 flex-shrink-0" />
                  <span>{faq.question}</span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-6 pb-4 pt-1 text-gray-300">
                <div className="pl-8">{faq.answer}</div>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
};

export default FaqSection;
