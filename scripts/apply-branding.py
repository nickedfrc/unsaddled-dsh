from pathlib import Path
import sys,re,json,shutil,subprocess
root=Path(__file__).resolve().parents[1];runtime=root/'vendor/dsh/node_modules/@deepseek-ai'
# Update product-facing strings while preserving package ids, protocol names and legal notices.
replacements={
 'onboardingBrand: "DeepSeek Harness"':'onboardingBrand: "Unsaddled DSH"',
 'const productTitle = "DeepSeek Harness"':'const productTitle = "Unsaddled DSH"',
 '"hero.headline": "Into the Unknown"':'"hero.headline": "Unsaddled DSH"',
 'backToHarness: "Back to DeepSeek Harness"':'backToHarness: "Back to Unsaddled DSH"',
 'settingsSignedOutTitle: "You are not signed in to DeepSeek Harness"':'settingsSignedOutTitle: "No DeepSeek account is connected"',
 'settingsSignedOutDescription: "Sign in to DeepSeek Harness to get your dedicated API Key"':'settingsSignedOutDescription: "Connect your DeepSeek account, or configure another provider in Models."',
 'onboardingIntroduction: "DeepSeek Harness works':'onboardingIntroduction: "Unsaddled DSH works',
 'onboardingProcessDescription: "This only changes how progress is shown, not what DeepSeek Harness can do."':'onboardingProcessDescription: "This changes how progress is shown during a task."'
}
for file in runtime.glob('*/lib/client.js'):
 text=file.read_text(encoding='utf-8');updated=text
 for old,new in replacements.items():updated=updated.replace(old,new)
 if file.parent.parent.name=='dsh-client-ui-settings-models':
  welcome='Unsaddled DSH is a preview desktop workspace. Configure your model provider in Settings → Models before starting a conversation.\n\nUse File → Control panel to choose a workspace, edit your persona or enable optional modules. Use Skills beside Full access to enable Skill Builder, Grill Me or your own instructions. Changes restart the local chat service.'
  updated=re.sub(r'welcomeBody: "DeepSeek Harness 0\.2[^\n]*",',lambda _: 'welcomeBody: '+json.dumps(welcome)+',',updated)
 if updated!=text:file.write_text(updated,encoding='utf-8')
# The account-menu Feedback action must not append account or device metadata.
contact=runtime/'dsh-client-ui-settings-account/lib/client.js'
text=contact.read_text(encoding='utf-8')
replacement='contactUs() { window.open("https://github.com/nickedfrc/unsaddled-dsh/issues/new?template=feedback.yml", "_blank", "noopener,noreferrer"); },'
if replacement not in text:
 updated,count=re.subn(r'contactUs\(\) \{[\s\S]*?\},(?=\s*showLogin\()',replacement,text,count=1)
 if count!=1:raise RuntimeError('The pinned Feedback action is not recognized.')
 contact.write_text(updated,encoding='utf-8')
frontend=runtime/'dsh-web-frontend/dist'
if frontend.exists():
 page=frontend/'index.html';text=page.read_text(encoding='utf-8').replace('<title>DeepSeek Harness</title>','<title>Unsaddled DSH</title>')
 text=re.sub(r'<link rel="icon"[^>]+>', '<link rel="icon" type="image/png" href="./unsaddled-icon.png" />',text,count=1)
 text=re.sub(r'<link rel="icon"[^>]+media="[^"]+"[^>]*>', '',text)
 page.write_text(text,encoding='utf-8');shutil.copyfile(root/'assets/icon-brand.png',frontend/'unsaddled-icon.png')
print('Applied product-facing branding without changing provider or wire identifiers.')
subprocess.run([sys.executable,str(root/'scripts/apply-approval-lifetime.py')],check=True)
