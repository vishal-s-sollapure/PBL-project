import { icon } from './icons.js';

export const MEDICAL_DISCLAIMER_TEXT =
  'LifeLink is a coordination platform for discovering potential blood donors and organising community assistance. It is not a blood bank, hospital, medical authority or emergency service. Donor suitability and transfusion decisions must be confirmed by qualified medical professionals. For urgent medical needs, contact a hospital or emergency service directly.';

export function renderMedicalDisclaimer(targetEl) {
  if (!targetEl) return;
  targetEl.innerHTML = `
    <div class="medical-disclaimer" role="note" aria-label="Medical disclaimer">
      <span class="medical-disclaimer-icon">${icon('alertTriangle', 20)}</span>
      <div>
        <strong>Important Medical Notice:</strong> ${MEDICAL_DISCLAIMER_TEXT}
      </div>
    </div>
  `;
}

export function renderFooter(targetEl) {
  if (!targetEl) return;
  targetEl.innerHTML = `
    <footer class="site-footer">
      <div class="container">
        <div class="footer-grid">
          <div>
            <div class="brand-link" style="color: #FFFFFF; margin-bottom: 0.75rem;">
              <span class="brand-mark">${icon('droplet', 20)}</span>
              <span>LifeLink</span>
            </div>
            <p style="font-size: 0.9rem; color: #CBD5E1;">
              Community Blood Donor and Emergency Volunteer Network — Connecting Donors. Supporting Communities. Saving Lives Together.
            </p>
            <p style="font-size: 0.82rem; color: #94A3B8; margin-bottom: 0;">
              College Engineering PBL Project · Aditya College of Engineering and Technology, Bengaluru.
            </p>
          </div>

          <div>
            <h3 class="footer-heading">Platform</h3>
            <ul class="footer-links">
              <li><a href="/find-donors.html">Find Blood Donors</a></li>
              <li><a href="/create-request.html">Submit Blood Request</a></li>
              <li><a href="/register.html">Register as Donor / Volunteer</a></li>
              <li><a href="/login.html">Sign In</a></li>
            </ul>
          </div>

          <div>
            <h3 class="footer-heading">Information</h3>
            <ul class="footer-links">
              <li><a href="/index.html#how-it-works">How It Works</a></li>
              <li><a href="/index.html#safety-privacy">Safety &amp; Privacy</a></li>
              <li><a href="/index.html#faq">Frequently Asked Questions</a></li>
              <li><a href="/index.html#about-project">About Academic Project</a></li>
            </ul>
          </div>

          <div>
            <h3 class="footer-heading">Emergency Helplines (India)</h3>
            <ul class="footer-links">
              <li>National Emergency: <strong>112</strong></li>
              <li>Ambulance Services: <strong>108 / 102</strong></li>
              <li>Blood Coordination: Contact nearest licensed hospital blood bank</li>
            </ul>
          </div>
        </div>

        <div class="footer-bottom">
          <span>LifeLink — Community Blood Donor &amp; Emergency Volunteer Network</span>
          <span>For coordination only; medical eligibility must be verified by qualified clinicians.</span>
        </div>
      </div>
    </footer>
  `;
}
