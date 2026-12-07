-- Retire gallery discovery without changing share tokens, snapshots or expiry.
-- The existing deletion trigger queues both canonical and stored R2 preview keys.
DELETE FROM gallery_entries;

DROP TRIGGER account_deleted_data;

DROP TRIGGER team_owner_transfer_apply;

DROP TRIGGER team_deleted_data;

DROP TRIGGER gallery_deleted_media;

DROP TRIGGER team_succession_detach;

DROP TRIGGER team_succession_command_apply;

DROP TRIGGER team_admin_owner_change_apply;

DROP TRIGGER team_project_move_publications;

DROP TABLE gallery_entries;

CREATE TRIGGER account_deleted_data
BEFORE DELETE ON users
BEGIN
  -- App-managed deletions insert their event in the same D1 batch before
  -- DELETE. Direct Better Auth deletion gets its event inside this trigger.
  INSERT INTO audit_events (
    id, event_type, entity_type, entity_id, target_user_id, metadata_json,
    created_at, actor_kind, actor_label, target_label
  )
  SELECT lower(hex(randomblob(16))), 'account.deleted', 'account_lifecycle',
    OLD.lifecycle_audit_ref, OLD.id,
    json_object('initiatedBy', 'self'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    'user', 'Deleted account', 'Deleted account (' || OLD.lifecycle_audit_ref || ')'
  WHERE NOT EXISTS (SELECT 1 FROM audit_events
    WHERE target_user_id = OLD.id AND entity_type = 'account_lifecycle' AND event_type = 'account.deleted');

  -- Detach only the minimized lifecycle history before removing identity-linked
  -- audit records. The random reference remains searchable across all periods.
  UPDATE audit_events SET target_user_id = NULL,
    target_label = 'Deleted account (' || entity_id || ')'
  WHERE target_user_id = OLD.id AND entity_type = 'account_lifecycle'
    AND entity_id = OLD.lifecycle_audit_ref;

  UPDATE audit_events SET actor_user_id = NULL, actor_label = 'Deleted account'
  WHERE actor_user_id = OLD.id AND entity_type = 'account_lifecycle';

  DELETE FROM verifications
  WHERE value = OLD.id OR lower(identifier) = lower(OLD.email)
    -- Parentheses keep D1's remote SQL parser from treating this END as the
    -- trigger terminator (cloudflare/workers-sdk#4727).
    OR (CASE WHEN json_valid(value) THEN
      lower(json_extract(value, '$.email')) = lower(OLD.email)
      OR json_extract(value, '$.userData.id') = OLD.id
    ELSE 0 END);

  DELETE FROM audit_events
  WHERE actor_user_id = OLD.id OR target_user_id = OLD.id
    OR (entity_type = 'user' AND entity_id = OLD.id)
    OR (entity_type = 'privacy_preference' AND entity_id = OLD.id)
    OR (entity_type = 'api_key' AND entity_id IN (SELECT id FROM apikey WHERE referenceId = OLD.id))
    OR (entity_type = 'passkey' AND entity_id IN (SELECT id FROM passkey WHERE userId = OLD.id))
    OR (entity_type = 'project' AND entity_id IN (SELECT id FROM projects WHERE owner_user_id = OLD.id))
    OR (entity_type = 'share' AND entity_id IN (SELECT token FROM shares WHERE owner_user_id = OLD.id OR project_id IN (SELECT id FROM projects WHERE owner_user_id = OLD.id)));

  DELETE FROM product_events
  WHERE user_id = OLD.id
    OR project_id IN (SELECT id FROM projects WHERE owner_user_id = OLD.id)
    OR share_token IN (SELECT token FROM shares WHERE owner_user_id = OLD.id OR project_id IN (SELECT id FROM projects WHERE owner_user_id = OLD.id));

  DELETE FROM shares
  WHERE owner_user_id = OLD.id OR project_id IN (SELECT id FROM projects WHERE owner_user_id = OLD.id);

  -- Cascades remove projects (including archived ones), layout presets, API
  -- keys, sessions, linked accounts, passkeys, creator facts and notice state.
END;

CREATE TRIGGER team_owner_transfer_apply
AFTER INSERT ON team_owner_transfers
BEGIN
  UPDATE team_members SET role = 'editor'
    WHERE organizationId = NEW.team_id AND userId = NEW.from_user_id AND role = 'owner';
  SELECT CASE WHEN changes() <> 1 THEN RAISE(ABORT, 'team_transfer_invalid') END;
  UPDATE team_members SET role = 'owner'
    WHERE organizationId = NEW.team_id AND userId = NEW.to_user_id AND role IN ('editor','viewer');
  SELECT CASE WHEN changes() <> 1 THEN RAISE(ABORT, 'team_transfer_invalid') END;
  -- Public snapshots belong to the team's current owner, never to its creator.
  UPDATE shares SET owner_user_id = NEW.to_user_id
    WHERE project_id IN (SELECT id FROM projects WHERE owner_team_id = NEW.team_id);
  INSERT INTO audit_events(id,actor_user_id,event_type,entity_type,entity_id,metadata_json,created_at,actor_kind,target_label)
    SELECT lower(hex(randomblob(16))),NEW.from_user_id,'team.ownership_transferred','team',id,
      json_object('previousOwnerId',NEW.from_user_id,'ownerId',NEW.to_user_id),
      strftime('%Y-%m-%dT%H:%M:%fZ','now'),'user',name FROM teams WHERE id = NEW.team_id;
  DELETE FROM team_owner_transfers WHERE team_id = NEW.team_id;
END;

CREATE TRIGGER team_deleted_data
BEFORE DELETE ON teams
BEGIN
  INSERT INTO audit_events(id,actor_user_id,event_type,entity_type,entity_id,metadata_json,created_at,actor_kind,target_label)
    SELECT lower(hex(randomblob(16))),m.userId,'team.deleted','team',OLD.id,
      json_object('projects',(SELECT count(*) FROM projects WHERE owner_team_id = OLD.id),
        'members',(SELECT count(*) FROM team_members WHERE organizationId = OLD.id)),
      strftime('%Y-%m-%dT%H:%M:%fZ','now'),'user',OLD.name
      FROM team_members m WHERE m.organizationId = OLD.id AND m.role = 'owner';
  DELETE FROM project_edit_leases WHERE project_id IN (SELECT id FROM projects WHERE owner_team_id = OLD.id);
  UPDATE team_invitations SET status = 'canceled' WHERE organizationId = OLD.id AND status = 'pending';
  DELETE FROM shares WHERE project_id IN (SELECT id FROM projects WHERE owner_team_id = OLD.id);
  DELETE FROM projects WHERE owner_team_id = OLD.id;
END;

CREATE TRIGGER team_succession_detach BEFORE DELETE ON users
WHEN EXISTS(SELECT 1 FROM team_members WHERE userId=OLD.id AND role='owner')
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM team_retention_deletions WHERE user_id=OLD.id) THEN RAISE(ABORT,'team_owner_required') END;
 INSERT OR IGNORE INTO team_succession_cases(id,team_id,owner_id,activity_at,removal_at,opened_at)
 SELECT lower(hex(randomblob(16))),organizationId,OLD.id,OLD.last_active_at,d.now,d.now
 FROM team_members JOIN team_retention_deletions d ON d.user_id=OLD.id WHERE userId=OLD.id AND role='owner';
 UPDATE team_succession_cases SET state='recovery',owner_id=NULL,
   recovery_at=(SELECT now FROM team_retention_deletions WHERE user_id=OLD.id),
   purge_at=strftime('%Y-%m-%dT%H:%M:%fZ',(SELECT now FROM team_retention_deletions WHERE user_id=OLD.id),'+90 days')
 WHERE owner_id=OLD.id AND state='open';
 UPDATE shares SET owner_user_id=NULL WHERE project_id IN (SELECT p.id FROM projects p JOIN team_succession_cases c ON c.team_id=p.owner_team_id WHERE c.state='recovery') AND owner_user_id=OLD.id;
 DELETE FROM project_edit_leases WHERE project_id IN (SELECT p.id FROM projects p JOIN team_succession_cases c ON c.team_id=p.owner_team_id WHERE c.state='recovery');
 INSERT OR IGNORE INTO team_succession_notices(id,case_id,user_id,event,due_at)
 SELECT lower(hex(randomblob(16))),c.id,m.userId,'ownerless',c.recovery_at FROM team_succession_cases c JOIN team_members m ON m.organizationId=c.team_id WHERE c.state='recovery' AND m.userId<>OLD.id;
 INSERT OR IGNORE INTO team_succession_notices(id,case_id,user_id,event,due_at)
 SELECT lower(hex(randomblob(16))),c.id,m.userId,'reminder30',strftime('%Y-%m-%dT%H:%M:%fZ',c.purge_at,'-30 days') FROM team_succession_cases c JOIN team_members m ON m.organizationId=c.team_id WHERE c.state='recovery' AND m.userId<>OLD.id;
 INSERT OR IGNORE INTO team_succession_notices(id,case_id,user_id,event,due_at)
 SELECT lower(hex(randomblob(16))),c.id,m.userId,'reminder7',strftime('%Y-%m-%dT%H:%M:%fZ',c.purge_at,'-7 days') FROM team_succession_cases c JOIN team_members m ON m.organizationId=c.team_id WHERE c.state='recovery' AND m.userId<>OLD.id;
END;

CREATE TRIGGER team_succession_command_apply AFTER INSERT ON team_succession_commands
BEGIN
 INSERT INTO team_succession_applications(id,case_id,user_id,requested_at)
 SELECT NEW.id,NEW.case_id,NEW.actor_id,NEW.now WHERE NEW.action='apply';
 INSERT INTO team_succession_notices(id,case_id,user_id,event,application_id,due_at)
 SELECT lower(hex(randomblob(16))),NEW.case_id,m.userId,'application',NEW.id,NEW.now FROM team_members m JOIN team_succession_cases c ON c.team_id=m.organizationId WHERE c.id=NEW.case_id AND NEW.action='apply';
 UPDATE team_succession_applications SET withdrawn_at=NEW.now WHERE case_id=NEW.case_id AND NEW.action='withdraw' AND user_id=NEW.actor_id;
 UPDATE team_succession_notices SET sent_at=NEW.now,uncertain=0,claimed_at=NULL WHERE id=NEW.notice_id AND case_id=NEW.case_id AND NEW.action='confirm-notice';
 UPDATE team_succession_notices SET uncertain=0,claimed_at=NULL,attempted_at=NULL,attempt_generation=attempt_generation+1 WHERE id=NEW.notice_id AND case_id=NEW.case_id AND NEW.action='retry-notice';
 -- Resolve before membership mutation, so read-only and explicit-transfer guards remain intact.
 UPDATE team_succession_cases SET state='resolved' WHERE id=NEW.case_id AND NEW.action='advance';
 INSERT INTO team_owner_transfers(team_id,from_user_id,to_user_id)
 SELECT c.team_id,c.owner_id,a.user_id FROM team_succession_cases c JOIN team_succession_applications a ON a.id=NEW.application_id
 WHERE c.id=NEW.case_id AND NEW.action='advance' AND c.owner_id IS NOT NULL;
 UPDATE team_members SET role='owner' WHERE organizationId=(SELECT team_id FROM team_succession_cases WHERE id=NEW.case_id AND owner_id IS NULL)
 AND userId=(SELECT user_id FROM team_succession_applications WHERE id=NEW.application_id) AND NEW.action='advance';
 UPDATE shares SET owner_user_id=(SELECT user_id FROM team_succession_applications WHERE id=NEW.application_id)
 WHERE project_id IN (SELECT p.id FROM projects p JOIN team_succession_cases c ON c.team_id=p.owner_team_id WHERE c.id=NEW.case_id) AND NEW.action='advance';
 INSERT OR IGNORE INTO team_succession_notices(id,case_id,user_id,event,due_at)
 SELECT lower(hex(randomblob(16))),NEW.case_id,m.userId,'outcome',NEW.now FROM team_members m JOIN team_succession_cases c ON c.team_id=m.organizationId WHERE c.id=NEW.case_id AND NEW.action='advance';
 INSERT INTO audit_events(id,actor_user_id,event_type,entity_type,entity_id,metadata_json,created_at,actor_kind,target_label)
 SELECT NEW.id,NEW.actor_id,'team.succession.'||NEW.action,'team',c.team_id,
 json_object('caseId',c.id,'applicationId',NEW.application_id,'noticeId',NEW.notice_id,'reason',NEW.reason),
 NEW.now,CASE WHEN NEW.actor_id IS NULL THEN 'system' ELSE 'user' END,t.name FROM team_succession_cases c JOIN teams t ON t.id=c.team_id WHERE c.id=NEW.case_id;
 DELETE FROM team_succession_commands WHERE id=NEW.id;
END;

CREATE TRIGGER team_admin_owner_change_apply AFTER INSERT ON team_admin_owner_changes
BEGIN
 UPDATE team_succession_cases SET state='resolved' WHERE team_id=NEW.team_id AND state IN ('open','recovery');
 INSERT INTO team_owner_transfers(team_id,from_user_id,to_user_id)
 SELECT NEW.team_id,NEW.owner_id,NEW.target_id WHERE NEW.owner_id IS NOT NULL;
 UPDATE team_members SET role='owner' WHERE organizationId=NEW.team_id AND userId=NEW.target_id AND NEW.owner_id IS NULL;
 UPDATE shares SET owner_user_id=NEW.target_id WHERE project_id IN (SELECT id FROM projects WHERE owner_team_id=NEW.team_id);
 INSERT OR IGNORE INTO team_succession_notices(id,case_id,user_id,event,due_at)
 SELECT lower(hex(randomblob(16))),c.id,m.userId,'outcome',NEW.now FROM team_succession_cases c JOIN team_members m ON m.organizationId=c.team_id
 WHERE c.team_id=NEW.team_id AND c.state='resolved';
 INSERT INTO audit_events(id,actor_user_id,event_type,entity_type,entity_id,metadata_json,created_at,actor_kind,target_label)
 SELECT NEW.id,NEW.actor_id,'team.owner_corrected','team',t.id,
 json_object('previousOwnerId',NEW.owner_id,'ownerId',NEW.target_id,'reason',NEW.reason),NEW.now,'user',t.name FROM teams t WHERE t.id=NEW.team_id;
 DELETE FROM team_admin_owner_changes WHERE id=NEW.id;
END;

CREATE TRIGGER team_project_move_publications
AFTER UPDATE OF owner_team_id ON projects
WHEN OLD.owner_user_id IS NOT NULL AND NEW.owner_team_id IS NOT NULL
BEGIN
  UPDATE shares
  SET owner_user_id = (
    SELECT userId FROM team_members
    WHERE organizationId = NEW.owner_team_id AND role = 'owner'
  )
  WHERE project_id = NEW.id;

END;
