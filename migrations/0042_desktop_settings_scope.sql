-- Opt-in management permission. Existing tokens and consents are unchanged.
UPDATE oauthResource SET allowedScopes=json_insert(allowedScopes, '$[#]', 'desktop:settings:manage')
WHERE identifier='https://trackdraw.app/api/desktop/session'
AND NOT EXISTS (SELECT 1 FROM json_each(allowedScopes) WHERE value='desktop:settings:manage');
UPDATE oauthClient SET scopes=json_insert(scopes, '$[#]', 'desktop:settings:manage')
WHERE clientId='trackdraw-desktop'
AND NOT EXISTS (SELECT 1 FROM json_each(scopes) WHERE value='desktop:settings:manage');
