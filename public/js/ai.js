// =================== AI DESCRIPTION GENERATION FUNCTIONS ===================

async function generateAIDescription() {
  const vendor = document.getElementById('expenseVendor').value;
  const amount = document.getElementById('expenseAmount').value;
  const date = document.getElementById('expenseDate').value;
  const category = document.getElementById('expenseCategory').value;
  if (!vendor || !amount || !date) {
    alert('Please fill in Vendor, Amount, and Date first before generating description');
    return;
  }
  const generateBtn = document.getElementById('generateDescriptionBtn');
  const aiStatus = document.getElementById('aiStatus');
  const originalBtnText = generateBtn.innerHTML;
  const amountNum = parseFloat(amount);
  generateBtn.disabled = true;
  generateBtn.innerHTML = amountNum < 75 ? '🎯 Analyzing Michael\'s Business...' : '📋 Checking Documentation Needs...';
  aiStatus.style.display = 'flex';
  try {
    const response = await fetch('/api/ai/generate-description', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vendor, amount: amountNum, date, category })
    });
    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
    const result = await response.json();
    if (result.success) {
      document.getElementById('expenseDescription').value = result.description;
      if (result.suggestedCategory && result.suggestedCategory !== category) {
        document.getElementById('expenseCategory').value = result.suggestedCategory;
        document.getElementById('aiCategoryDisplay').style.display = 'block';
        document.getElementById('aiCategoryText').textContent = result.suggestedCategory;
      }
      document.getElementById('expenseDeductible').value = 'Yes';
      showTaxCompliance(result.taxOptimized, result.complianceNotes, {
        michaelContext: result.michaelContext,
        businessJustification: result.businessJustification,
        auditStrength: result.auditStrength,
        confidence: result.confidence,
        nextSteps: result.nextSteps,
        deductible: result.deductible
      });
      if (amountNum < 75) {
        showTemporaryMessage(`✅ Fully deductible: ${result.michaelContext}`, 'success');
      } else {
        showTemporaryMessage(`📋 Deductible with documentation: ${result.michaelContext}`, 'warning');
      }
      window.lastMichaelData = {
        michaelContext: result.michaelContext,
        businessJustification: result.businessJustification,
        auditStrength: result.auditStrength,
        documentationRequired: result.nextSteps?.includes('OBTAIN RECEIPT'),
        under75: amountNum < 75
      };
    } else {
      throw new Error(result.error || 'Failed to generate Michael-specific analysis');
    }
  } catch (error) {
    console.error('Michael-Specific Analysis Error:', error);
    const fallbackDescription = generateMichaelFallback(vendor, parseFloat(amount), category);
    document.getElementById('expenseDescription').value = fallbackDescription;
    showTaxCompliance(true, 'Using basic Michael business description - system temporarily unavailable');
  }
  generateBtn.disabled = false;
  generateBtn.innerHTML = originalBtnText;
  aiStatus.style.display = 'none';
}

function generateMichaelFallback(vendor, amount, category) {
  const desc = {
    'Travel & Transportation': `Business travel expense to ${vendor} for client home visits, GAL court appearances, or property management - necessary transportation for Michael's LCSW practice operations and professional service delivery`,
    'Meals & Entertainment': `Professional business meal at ${vendor} for client consultation, colleague meeting, or professional networking - directly related to Michael's therapy practice development and professional relationships`,
    'Office Expenses': `Office supplies and professional materials from ${vendor} for therapy practice operations - necessary for client file management, case documentation, and professional service delivery in Michael's LCSW practice`,
    'Marketing & Advertising': `Community outreach and professional marketing expense at ${vendor} for Big Red Bus mental health awareness initiative - business development through community engagement and referral source development`,
    'Professional Development': `Professional development expense at ${vendor} for continuing education and clinical skill enhancement - required for LCSW license maintenance and improved therapeutic service delivery`,
    'Professional Services': `Professional consultation expense with ${vendor} for legal, accounting, or clinical services - necessary professional support for Michael's therapy practice and GAL work operations`,
    'Utilities': `Business communication and utility services from ${vendor} - essential infrastructure for Michael's therapy practice operations and client communication`,
    'Professional Insurance': `Professional liability insurance payment to ${vendor} - required malpractice coverage for Michael's LCSW practice enabling therapy services and expert witness work`
  };
  return desc[category] || `Business expense with ${vendor} for Michael's comprehensive LCSW practice operations including individual therapy, family services, GAL work, and community mental health initiatives`;
}

window.addEventListener('load', function () {
  window.lastMichaelData = null;
});

function showTaxCompliance(isOptimized, notes, michaelData = {}) {
  const indicator = document.getElementById('taxComplianceIndicator');
  const complianceText = document.getElementById('complianceText');
  let michaelDisplay = document.getElementById('michaelSpecificDisplay');
  if (!michaelDisplay) {
    michaelDisplay = document.createElement('div');
    michaelDisplay.id = 'michaelSpecificDisplay';
    michaelDisplay.style.cssText = `background:#f0f9ff;border:1px solid #0ea5e9;border-radius:8px;padding:15px;margin-top:10px;font-size:14px;display:none;`;
    indicator.parentNode.insertBefore(michaelDisplay, indicator.nextSibling);
  }
  if (michaelData.michaelContext) {
    let content = '';
    if (michaelData.deductible === 'Yes' && !michaelData.nextSteps?.includes('OBTAIN RECEIPT')) {
      content = `
        <div style="color:#0c4a6e;font-weight:600;margin-bottom:8px;">✅ FULLY DEDUCTIBLE: ${michaelData.michaelContext}</div>
        <div style="font-size:13px;color:#075985;margin-bottom:8px;"><strong>Business Context:</strong> ${michaelData.businessJustification}</div>
        <div style="font-size:12px;color:#0369a1;background:#e0f2fe;padding:8px;border-radius:4px;">
          <strong>Audit Strength:</strong> ${michaelData.auditStrength} | <strong>Confidence:</strong> ${Math.round((michaelData.confidence || 0.95)*100)}%
          <br><strong>Next Steps:</strong> ${michaelData.nextSteps || 'None required - expense is fully documented'}
        </div>`;
      michaelDisplay.style.background = '#f0f9ff';
      michaelDisplay.style.borderColor = '#0ea5e9';
    } else if (michaelData.nextSteps?.includes('OBTAIN RECEIPT')) {
      content = `
        <div style="color:#ea580c;font-weight:600;margin-bottom:8px;">📋 DOCUMENTATION REQUIRED: ${michaelData.michaelContext}</div>
        <div style="font-size:13px;color:#c2410c;margin-bottom:8px;"><strong>Business Justification:</strong> ${michaelData.businessJustification}</div>
        <div style="font-size:12px;color:#ea580c;background:#fff7ed;padding:8px;border-radius:4px;max-height:120px;overflow-y:auto;">
          <strong>Required Documentation Steps:</strong>
          <div style="white-space: pre-line; margin-top: 4px;">${michaelData.nextSteps}</div>
        </div>`;
      michaelDisplay.style.background = '#fff7ed';
      michaelDisplay.style.borderColor = '#fb923c';
    }
    michaelDisplay.innerHTML = content;
    michaelDisplay.style.display = 'block';
  }
  if (isOptimized) {
    indicator.style.background = '#d4edda';
    indicator.style.borderColor = '#c3e6cb';
    complianceText.innerHTML = '✅ ' + (notes || 'IRS-compliant business purpose established for Michael\'s LCSW practice.');
  } else {
    indicator.style.background = '#fff3cd';
    indicator.style.borderColor = '#ffeaa7';
    complianceText.innerHTML = '⚠️ ' + (notes || 'Additional documentation required for maximum tax benefit.');
  }
  indicator.style.display = 'block';
}

function showTemporaryMessage(text, type) {
  // Simple toast behavior using alert-like fallback
  console.log(type === 'success' ? 'SUCCESS:' : 'INFO:', text);
}

// =================== END AI FUNCTIONS ===================

// Expose to global scope for inline onclick handlers
window.generateAIDescription = generateAIDescription;
window.showTaxCompliance = showTaxCompliance;
window.showTemporaryMessage = showTemporaryMessage;
