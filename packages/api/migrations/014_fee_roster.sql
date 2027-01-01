-- Preserve issued fees and their payment audit trail if roster membership is edited.
ALTER TABLE niw_private.member_fee ADD CONSTRAINT member_fee_roster_fk
    FOREIGN KEY (user_id, semester_id) REFERENCES niw_private.roster_member(user_id, semester_id);
