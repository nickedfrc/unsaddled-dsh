from pathlib import Path
import sys,re
root=Path(__file__).resolve().parents[1];runtime=root/'vendor/dsh/node_modules/@deepseek-ai'
# Update product-facing strings while preserving package ids, protocol names and legal notices.
replacements={
 'onboardingBrand: "DeepSeek Harness"':'onboardingBrand: "Unsaddled DSH"',
 'backToHarness: "Back to DeepSeek Harness"':'backToHarness: "Back to Unsaddled DSH"',
 'settingsSignedOutTitle: "You are not signed in to DeepSeek Harness"':'settingsSignedOutTitle: "No DeepSeek account is connected"',
 'settingsSignedOutDescription: "Sign in to DeepSeek Harness to get your dedicated API Key"':'settingsSignedOutDescription: "Connect your DeepSeek account, or configure another provider in Models."',
 'onboardingIntroduction: "DeepSeek Harness works':'onboardingIntroduction: "Unsaddled DSH works',
 'onboardingProcessDescription: "This only changes how progress is shown, not what DeepSeek Harness can do."':'onboardingProcessDescription: "This changes how progress is shown during a task."'
}
for file in runtime.glob('*/lib/client.js'):
 text=file.read_text(encoding='utf-8');updated=text
 for old,new in replacements.items():updated=updated.replace(old,new)
 if updated!=text:file.write_text(updated,encoding='utf-8')
print('Applied product-facing branding without changing provider or wire identifiers.')
