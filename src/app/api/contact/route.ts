import { NextResponse } from 'next/server';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function POST(request: Request) {
  try {
    const { name, email, phone, signageType, message } = await request.json();

    // Basic Validation
    if (!name || !email || !message) {
      return NextResponse.json(
        { success: false, error: 'Name, email, and message are required.' },
        { status: 400 }
      );
    }

    const WORDPRESS_URL = process.env.NEXT_PUBLIC_WORDPRESS_URL || 'http://localhost:8080';
    
    // 1. Persist to WordPress Database as a "Comment" lead
    // Attached to post ID 1 (default Hello World post in any fresh WP setup)
    const wpCommentBody = {
      post: 1,
      author_name: name,
      author_email: email,
      content: `
[LEAD INQUIRY FORM SUBMISSION]
📞 Phone: ${phone || 'Not provided'}
🏷️ Signage Type: ${signageType}
💬 Project Details:
${message}
      `.trim()
    };

    let wpSaved = false;
    let wpErrorMsg = '';

    try {
      const wpResponse = await fetch(`${WORDPRESS_URL}/wp-json/wp/v2/comments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(wpCommentBody),
      });

      if (wpResponse.ok) {
        wpSaved = true;
      } else {
        const errText = await wpResponse.text();
        wpErrorMsg = `WordPress returned status ${wpResponse.status}: ${errText}`;
        console.warn('WordPress leads database warning:', wpErrorMsg);
      }
    } catch (wpError: any) {
      wpErrorMsg = wpError?.message || 'Connection failed';
      console.error('Failed to connect to WordPress database:', wpError);
    }

    // 2. Trigger Resend Email Notification (Optional - if key exists)
    const RESEND_API_KEY = process.env.RESEND_API_KEY;
    let emailSent = false;
    let emailErrorMsg = '';

    if (RESEND_API_KEY) {
      const safeName = escapeHtml(String(name));
      const safeEmail = escapeHtml(String(email));
      const safePhone = phone ? escapeHtml(String(phone)) : 'Not provided';
      const safeSignageType = escapeHtml(String(signageType || 'Custom Signage'));
      const safeMessage = escapeHtml(String(message)).replace(/\r?\n/g, '<br />');
      const telHref = phone ? `tel:${String(phone).replace(/[^+\d]/g, '')}` : '';
      const submittedAt = new Intl.DateTimeFormat('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Asia/Kolkata',
      }).format(new Date());

      const emailHtml = `
        <!DOCTYPE html>
        <html lang="en">
        <head>
          <meta charset="UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>New Signage Inquiry</title>
        </head>
        <body style="margin: 0; padding: 0; background-color: #F7F4F0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1E1E2A;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #F7F4F0; padding: 32px 16px;">
            <tr>
              <td align="center">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 600px; background-color: #FFFFFF; border-radius: 20px; overflow: hidden; border: 1px solid #EDE5DA; box-shadow: 0 10px 30px rgba(30, 30, 42, 0.06);">
                  <!-- Header -->
                  <tr>
                    <td style="background-color: #D45C2A; background: linear-gradient(135deg, #D45C2A 0%, #F5A623 100%); padding: 32px 28px; text-align: left; color: #FFFFFF;">
                      <span style="display: inline-block; background-color: rgba(255, 255, 255, 0.2); color: #FFFFFF; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; padding: 5px 12px; border-radius: 999px; margin-bottom: 12px;">
                        New Website Lead
                      </span>
                      <h1 style="margin: 0; font-size: 24px; line-height: 1.25; font-weight: 700; color: #FFFFFF;">
                        ${safeName} is inquiring about ${safeSignageType}
                      </h1>
                      <p style="margin: 8px 0 0 0; font-size: 13px; color: rgba(255, 255, 255, 0.9);">
                        Isha Signages &bull; Received ${submittedAt} IST
                      </p>
                    </td>
                  </tr>

                  <!-- Body -->
                  <tr>
                    <td style="padding: 28px;">
                      <!-- Contact Details Card -->
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #FCF9F5; border: 1px solid #F0E6D8; border-radius: 14px; margin-bottom: 22px;">
                        <tr>
                          <td style="padding: 16px 20px; border-bottom: 1px solid #F0E6D8;">
                            <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #8E8E9E; margin-bottom: 4px;">Client Name</div>
                            <div style="font-size: 16px; font-weight: 600; color: #1E1E2A;">${safeName}</div>
                          </td>
                        </tr>
                        <tr>
                          <td style="padding: 16px 20px; border-bottom: 1px solid #F0E6D8;">
                            <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #8E8E9E; margin-bottom: 4px;">Email Address</div>
                            <div style="font-size: 15px; font-weight: 600;">
                              <a href="mailto:${safeEmail}" style="color: #D45C2A; text-decoration: none;">${safeEmail}</a>
                            </div>
                          </td>
                        </tr>
                        <tr>
                          <td style="padding: 16px 20px; border-bottom: 1px solid #F0E6D8;">
                            <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #8E8E9E; margin-bottom: 4px;">Phone Number</div>
                            <div style="font-size: 15px; font-weight: 600; color: #1E1E2A;">
                              ${telHref ? `<a href="${telHref}" style="color: #1E1E2A; text-decoration: none;">${safePhone}</a>` : safePhone}
                            </div>
                          </td>
                        </tr>
                        <tr>
                          <td style="padding: 16px 20px;">
                            <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #8E8E9E; margin-bottom: 6px;">Signage Interest</div>
                            <span style="display: inline-block; background-color: #FDE6D4; color: #B84718; padding: 5px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; letter-spacing: 0.03em;">
                              ${safeSignageType.toUpperCase()}
                            </span>
                          </td>
                        </tr>
                      </table>

                      <!-- Message Box -->
                      <div style="background-color: #FFF8F4; border-left: 4px solid #D45C2A; padding: 18px 20px; border-radius: 0 12px 12px 0; margin-bottom: 26px;">
                        <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #D45C2A; margin-bottom: 8px;">
                          Project Specifications
                        </div>
                        <div style="font-size: 15px; line-height: 1.65; color: #3A3A4A;">
                          ${safeMessage}
                        </div>
                      </div>

                      <!-- Action Buttons -->
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                        <tr>
                          <td align="center">
                            <a href="mailto:${safeEmail}?subject=${encodeURIComponent(`Re: Your ${signageType} Inquiry - Isha Signages`)}" style="display: inline-block; background-color: #D45C2A; background: linear-gradient(135deg, #D45C2A 0%, #F5A623 100%); color: #FFFFFF; padding: 13px 24px; border-radius: 999px; text-decoration: none; font-size: 14px; font-weight: 600; margin: 4px;">
                              Reply to ${safeName}
                            </a>
                            <a href="${WORDPRESS_URL}/wp-admin/edit-comments.php" style="display: inline-block; background-color: #F5EFE8; color: #1E1E2A; padding: 13px 22px; border-radius: 999px; text-decoration: none; font-size: 14px; font-weight: 600; margin: 4px; border: 1px solid #E6DDD0;">
                              View in WordPress
                            </a>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>

                  <!-- Footer -->
                  <tr>
                    <td style="background-color: #FAF7F3; padding: 18px 28px; text-align: center; font-size: 12px; line-height: 1.5; color: #8E8E9E; border-top: 1px solid #F0E6D8;">
                      <strong style="color: #5C5C6E;">Isha Signages</strong> &bull; Sai Mandir Road, Ambikapur, Chhattisgarh 497001<br />
                      Phone: +91 62650 95664 &bull; ishasignages11@gmail.com
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
      `;

      try {
        const resendResponse = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${RESEND_API_KEY}`,
          },
          body: JSON.stringify({
            from: 'Isha Signages Leads <onboarding@resend.dev>',
            to: process.env.CONTACT_EMAIL || 'ishasignages11@gmail.com',
            replyTo: email,
            subject: `New Signage Inquiry: ${name} [${signageType}]`,
            html: emailHtml,
          }),
        });

        if (resendResponse.ok) {
          emailSent = true;
        } else {
          const errText = await resendResponse.text();
          emailErrorMsg = `Resend API returned status ${resendResponse.status}: ${errText}`;
          console.error(emailErrorMsg);
        }
      } catch (emailError: any) {
        emailErrorMsg = emailError?.message || 'Connection failed';
        console.error('Failed to send lead email via Resend:', emailError);
      }
    } else {
      console.log('[Resend API] Skipping email notification. RESEND_API_KEY environment variable is not defined.');
    }

    // Success response
    return NextResponse.json({
      success: true,
      message: 'Your inquiry has been submitted successfully!',
      wpSaved,
      emailSent,
      wpError: wpSaved ? undefined : wpErrorMsg,
      emailError: emailSent || !RESEND_API_KEY ? undefined : emailErrorMsg
    });

  } catch (error: any) {
    console.error('API Contact route error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'An unexpected error occurred.' },
      { status: 500 }
    );
  }
}
