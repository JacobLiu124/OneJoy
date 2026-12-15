
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "app_switches": {
                  Row: {
                    "is_on": boolean,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "is_on"?: boolean,"name": string
                  }
                  Update: {
                    "is_on"?: boolean,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"bible_books": {
                  Row: {
                    "chapters": number,"name": string,"position": number,"section": string,"testament": string
                  }
                  ComputedFields: never
                  Insert: {
                    "chapters": number,"name": string,"position": number,"section": string,"testament": string
                  }
                  Update: {
                    "chapters"?: number,"name"?: string,"position"?: number,"section"?: string,"testament"?: string
                  }
                  Relationships: [
                    
                  ]
                },"blocks": {
                  Row: {
                    "blocked_id": string,"blocker_id": string,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_id": string,"blocker_id": string,"created_at"?: string
                  }
                  Update: {
                    "blocked_id"?: string,"blocker_id"?: string,"created_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "blocks_blocked_id_fkey"
      columns: ["blocked_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "blocks_blocker_id_fkey"
      columns: ["blocker_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"chapters_read": {
                  Row: {
                    "book": string,"chapter": number,"read_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "book": string,"chapter": number,"read_at"?: string,"user_id": string
                  }
                  Update: {
                    "book"?: string,"chapter"?: number,"read_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "chapters_read_book_fkey"
      columns: ["book"]
isOneToOne: false
      referencedRelation: "bible_books"
      referencedColumns: ["name"]
    },{
      foreignKeyName: "chapters_read_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"check_ins": {
                  Row: {
                    "created_at": string,"local_date": string,"reading": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"local_date": string,"reading"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"local_date"?: string,"reading"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "check_ins_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"comments": {
                  Row: {
                    "author_id": string | null,"body": string,"created_at": string,"edited_at": string | null,"former_author_id": string | null,"id": string,"post_id": string,"removed_at": string | null,"removed_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"body": string,"created_at"?: string,"edited_at"?: string | null,"former_author_id"?: string | null,"id"?: string,"post_id": string,"removed_at"?: string | null,"removed_by"?: string | null
                  }
                  Update: {
                    "author_id"?: string | null,"body"?: string,"created_at"?: string,"edited_at"?: string | null,"former_author_id"?: string | null,"id"?: string,"post_id"?: string,"removed_at"?: string | null,"removed_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "comments_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "feed_posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_removed_by_fkey"
      columns: ["removed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"debate_actions": {
                  Row: {
                    "action": string,"actor_id": string | null,"actor_username": string,"created_at": string,"debate_id": string | null,"id": string,"target_username": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"actor_username": string,"created_at"?: string,"debate_id"?: string | null,"id"?: string,"target_username"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"actor_username"?: string,"created_at"?: string,"debate_id"?: string | null,"id"?: string,"target_username"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "debate_actions_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_actions_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_actions_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_reminders_due"
      referencedColumns: ["debate_id"]
    },{
      foreignKeyName: "debate_actions_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debates"
      referencedColumns: ["id"]
    }
                  ]
                },"debate_ballots": {
                  Row: {
                    "agrees": boolean,"user_id": string,"vote_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agrees": boolean,"user_id": string,"vote_id": string
                  }
                  Update: {
                    "agrees"?: boolean,"user_id"?: string,"vote_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "debate_ballots_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_ballots_vote_id_fkey"
      columns: ["vote_id"]
isOneToOne: false
      referencedRelation: "debate_open_votes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_ballots_vote_id_fkey"
      columns: ["vote_id"]
isOneToOne: false
      referencedRelation: "debate_votes"
      referencedColumns: ["id"]
    }
                  ]
                },"debate_comments": {
                  Row: {
                    "author_id": string | null,"body": string | null,"created_at": string,"debate_id": string,"deleted_at": string | null,"former_author_id": string | null,"id": string,"point_id": string,"removed_at": string | null,"removed_by_action": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"body"?: string | null,"created_at"?: string,"debate_id": string,"deleted_at"?: string | null,"former_author_id"?: string | null,"id"?: string,"point_id": string,"removed_at"?: string | null,"removed_by_action"?: string | null
                  }
                  Update: {
                    "author_id"?: string | null,"body"?: string | null,"created_at"?: string,"debate_id"?: string,"deleted_at"?: string | null,"former_author_id"?: string | null,"id"?: string,"point_id"?: string,"removed_at"?: string | null,"removed_by_action"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "debate_comments_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_comments_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_comments_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_reminders_due"
      referencedColumns: ["debate_id"]
    },{
      foreignKeyName: "debate_comments_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_comments_point_id_fkey"
      columns: ["point_id"]
isOneToOne: false
      referencedRelation: "debate_points"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_comments_point_id_fkey"
      columns: ["point_id"]
isOneToOne: false
      referencedRelation: "debate_points_view"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_comments_removed_by_action_fkey"
      columns: ["removed_by_action"]
isOneToOne: false
      referencedRelation: "debate_action_log"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_comments_removed_by_action_fkey"
      columns: ["removed_by_action"]
isOneToOne: false
      referencedRelation: "debate_actions"
      referencedColumns: ["id"]
    }
                  ]
                },"debate_draft_versions": {
                  Row: {
                    "body": string,"debate_id": string,"id": string,"saved_at": string,"saved_by": string | null,"side": string,"turn_no": number
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"debate_id": string,"id"?: string,"saved_at"?: string,"saved_by"?: string | null,"side": string,"turn_no": number
                  }
                  Update: {
                    "body"?: string,"debate_id"?: string,"id"?: string,"saved_at"?: string,"saved_by"?: string | null,"side"?: string,"turn_no"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "debate_draft_versions_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_draft_versions_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_reminders_due"
      referencedColumns: ["debate_id"]
    },{
      foreignKeyName: "debate_draft_versions_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_draft_versions_saved_by_fkey"
      columns: ["saved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"debate_drafts": {
                  Row: {
                    "body": string,"debate_id": string,"locked_by": string | null,"locked_until": string | null,"ready_by": string | null,"side": string,"turn_no": number,"updated_at": string,"updated_by": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"debate_id": string,"locked_by"?: string | null,"locked_until"?: string | null,"ready_by"?: string | null,"side": string,"turn_no": number,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Update: {
                    "body"?: string,"debate_id"?: string,"locked_by"?: string | null,"locked_until"?: string | null,"ready_by"?: string | null,"side"?: string,"turn_no"?: number,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "debate_drafts_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_drafts_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_reminders_due"
      referencedColumns: ["debate_id"]
    },{
      foreignKeyName: "debate_drafts_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_drafts_locked_by_fkey"
      columns: ["locked_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_drafts_ready_by_fkey"
      columns: ["ready_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_drafts_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"debate_email_opt_outs": {
                  Row: {
                    "user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "user_id": string
                  }
                  Update: {
                    "user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "debate_email_opt_outs_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"debate_members": {
                  Row: {
                    "debate_id": string,"joined_at": string,"left_at": string | null,"role": string,"side": string,"user_id": string,"was_removed": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "debate_id": string,"joined_at"?: string,"left_at"?: string | null,"role"?: string,"side": string,"user_id": string,"was_removed"?: boolean
                  }
                  Update: {
                    "debate_id"?: string,"joined_at"?: string,"left_at"?: string | null,"role"?: string,"side"?: string,"user_id"?: string,"was_removed"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "debate_members_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_members_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_reminders_due"
      referencedColumns: ["debate_id"]
    },{
      foreignKeyName: "debate_members_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"debate_penalties": {
                  Row: {
                    "given_at": string,"is_ban": boolean,"until": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "given_at"?: string,"is_ban"?: boolean,"until"?: string | null,"user_id": string
                  }
                  Update: {
                    "given_at"?: string,"is_ban"?: boolean,"until"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "debate_penalties_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"debate_points": {
                  Row: {
                    "approved_by": string | null,"author_id": string | null,"body": string | null,"debate_id": string,"id": string,"removal": string | null,"removed_at": string | null,"removed_by_action": string | null,"sent_at": string,"side": string,"turn_no": number,"was_approved": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "approved_by"?: string | null,"author_id"?: string | null,"body"?: string | null,"debate_id": string,"id"?: string,"removal"?: string | null,"removed_at"?: string | null,"removed_by_action"?: string | null,"sent_at"?: string,"side": string,"turn_no": number,"was_approved"?: boolean
                  }
                  Update: {
                    "approved_by"?: string | null,"author_id"?: string | null,"body"?: string | null,"debate_id"?: string,"id"?: string,"removal"?: string | null,"removed_at"?: string | null,"removed_by_action"?: string | null,"sent_at"?: string,"side"?: string,"turn_no"?: number,"was_approved"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "debate_points_approved_by_fkey"
      columns: ["approved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_points_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_points_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_points_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_reminders_due"
      referencedColumns: ["debate_id"]
    },{
      foreignKeyName: "debate_points_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_points_removed_by_action_fkey"
      columns: ["removed_by_action"]
isOneToOne: false
      referencedRelation: "debate_action_log"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_points_removed_by_action_fkey"
      columns: ["removed_by_action"]
isOneToOne: false
      referencedRelation: "debate_actions"
      referencedColumns: ["id"]
    }
                  ]
                },"debate_reminders": {
                  Row: {
                    "attempts": number,"claimed_at": string | null,"created_at": string,"deadline": string,"debate_id": string,"error": string | null,"id": string,"sent_at": string | null,"side": string,"status": string,"turn_no": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"claimed_at"?: string | null,"created_at"?: string,"deadline": string,"debate_id": string,"error"?: string | null,"id"?: string,"sent_at"?: string | null,"side": string,"status"?: string,"turn_no": number,"user_id": string
                  }
                  Update: {
                    "attempts"?: number,"claimed_at"?: string | null,"created_at"?: string,"deadline"?: string,"debate_id"?: string,"error"?: string | null,"id"?: string,"sent_at"?: string | null,"side"?: string,"status"?: string,"turn_no"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "debate_reminders_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_reminders_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_reminders_due"
      referencedColumns: ["debate_id"]
    },{
      foreignKeyName: "debate_reminders_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_reminders_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"debate_reports": {
                  Row: {
                    "comment_id": string | null,"created_at": string,"debate_id": string | null,"id": string,"kind": string,"note": string | null,"point_id": string | null,"reason": string | null,"reporter_id": string | null,"reporter_username": string,"resolved_at": string | null,"resolved_by": string | null,"snapshot": string,"status": string,"target_user_id": string | null,"target_username": string,"thing_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comment_id"?: string | null,"created_at"?: string,"debate_id"?: string | null,"id"?: string,"kind": string,"note"?: string | null,"point_id"?: string | null,"reason"?: string | null,"reporter_id"?: string | null,"reporter_username": string,"resolved_at"?: string | null,"resolved_by"?: string | null,"snapshot"?: string,"status"?: string,"target_user_id"?: string | null,"target_username": string,"thing_id": string
                  }
                  Update: {
                    "comment_id"?: string | null,"created_at"?: string,"debate_id"?: string | null,"id"?: string,"kind"?: string,"note"?: string | null,"point_id"?: string | null,"reason"?: string | null,"reporter_id"?: string | null,"reporter_username"?: string,"resolved_at"?: string | null,"resolved_by"?: string | null,"snapshot"?: string,"status"?: string,"target_user_id"?: string | null,"target_username"?: string,"thing_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "debate_reports_comment_id_fkey"
      columns: ["comment_id"]
isOneToOne: false
      referencedRelation: "debate_comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_reports_comment_id_fkey"
      columns: ["comment_id"]
isOneToOne: false
      referencedRelation: "debate_comments_view"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_reports_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_reports_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_reminders_due"
      referencedColumns: ["debate_id"]
    },{
      foreignKeyName: "debate_reports_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_reports_point_id_fkey"
      columns: ["point_id"]
isOneToOne: false
      referencedRelation: "debate_points"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_reports_point_id_fkey"
      columns: ["point_id"]
isOneToOne: false
      referencedRelation: "debate_points_view"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_reports_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_reports_target_user_id_fkey"
      columns: ["target_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"debate_requests": {
                  Row: {
                    "as_captain": boolean,"created_at": string,"debate_id": string,"id": string,"kind": string,"reason": string | null,"side": string,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "as_captain"?: boolean,"created_at"?: string,"debate_id": string,"id"?: string,"kind": string,"reason"?: string | null,"side": string,"status"?: string,"user_id": string
                  }
                  Update: {
                    "as_captain"?: boolean,"created_at"?: string,"debate_id"?: string,"id"?: string,"kind"?: string,"reason"?: string | null,"side"?: string,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "debate_requests_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_requests_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_reminders_due"
      referencedColumns: ["debate_id"]
    },{
      foreignKeyName: "debate_requests_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_requests_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"debate_testers": {
                  Row: {
                    "user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "user_id": string
                  }
                  Update: {
                    "user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "debate_testers_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"debate_votes": {
                  Row: {
                    "created_at": string,"debate_id": string,"decided_at": string | null,"id": string,"reason": string,"side": string,"started_by": string,"status": string,"target_id": string,"turn_no": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"debate_id": string,"decided_at"?: string | null,"id"?: string,"reason": string,"side": string,"started_by": string,"status"?: string,"target_id": string,"turn_no"?: number | null
                  }
                  Update: {
                    "created_at"?: string,"debate_id"?: string,"decided_at"?: string | null,"id"?: string,"reason"?: string,"side"?: string,"started_by"?: string,"status"?: string,"target_id"?: string,"turn_no"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "debate_votes_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_votes_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_reminders_due"
      referencedColumns: ["debate_id"]
    },{
      foreignKeyName: "debate_votes_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_votes_started_by_fkey"
      columns: ["started_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_votes_target_id_fkey"
      columns: ["target_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"debates": {
                  Row: {
                    "background": string | null,"closed_at": string | null,"created_at": string,"deadline": string | null,"declined_count": number,"id": string,"is_hidden": boolean,"is_private": boolean,"is_test": boolean,"outcome": string | null,"owner_id": string | null,"owner_side": string,"phase": string,"removed_at": string | null,"starts_at": string,"statement": string,"team_size": number,"turn_hours": number,"turn_no": number | null,"assert_not_started": undefined | null
                  }
                  ComputedFields: "assert_not_started"
                  Insert: {
                    "background"?: string | null,"closed_at"?: string | null,"created_at"?: string,"deadline"?: string | null,"declined_count"?: number,"id"?: string,"is_hidden"?: boolean,"is_private"?: boolean,"is_test"?: boolean,"outcome"?: string | null,"owner_id"?: string | null,"owner_side": string,"phase"?: string,"removed_at"?: string | null,"starts_at": string,"statement": string,"team_size": number,"turn_hours": number,"turn_no"?: number | null
                  }
                  Update: {
                    "background"?: string | null,"closed_at"?: string | null,"created_at"?: string,"deadline"?: string | null,"declined_count"?: number,"id"?: string,"is_hidden"?: boolean,"is_private"?: boolean,"is_test"?: boolean,"outcome"?: string | null,"owner_id"?: string | null,"owner_side"?: string,"phase"?: string,"removed_at"?: string | null,"starts_at"?: string,"statement"?: string,"team_size"?: number,"turn_hours"?: number,"turn_no"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "debates_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"denomination_requests": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"reviewed_at": string | null,"reviewed_by": string | null,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "denomination_requests_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "denomination_requests_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"former_blocks": {
                  Row: {
                    "blocker_id": string,"former_author_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocker_id": string,"former_author_id": string
                  }
                  Update: {
                    "blocker_id"?: string,"former_author_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "former_blocks_blocker_id_fkey"
      columns: ["blocker_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"global_restrictions": {
                  Row: {
                    "banned": boolean,"muted_until": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "banned"?: boolean,"muted_until"?: string | null,"user_id": string
                  }
                  Update: {
                    "banned"?: boolean,"muted_until"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "global_restrictions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"global_shares": {
                  Row: {
                    "reading_date": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "reading_date": string,"user_id": string
                  }
                  Update: {
                    "reading_date"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "global_shares_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"goal_history": {
                  Row: {
                    "effective_week_start": string,"goal": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "effective_week_start": string,"goal": number,"user_id": string
                  }
                  Update: {
                    "effective_week_start"?: string,"goal"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "goal_history_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"group_invites": {
                  Row: {
                    "code": string,"created_at": string,"created_by": string | null,"expires_at": string,"group_id": string,"revoked": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "code"?: string,"created_at"?: string,"created_by"?: string | null,"expires_at": string,"group_id": string,"revoked"?: boolean
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"created_by"?: string | null,"expires_at"?: string,"group_id"?: string,"revoked"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_invites_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_invites_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"group_members": {
                  Row: {
                    "banned": boolean,"group_id": string,"joined_at": string,"muted_until": string | null,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "banned"?: boolean,"group_id": string,"joined_at"?: string,"muted_until"?: string | null,"role"?: string,"user_id": string
                  }
                  Update: {
                    "banned"?: boolean,"group_id"?: string,"joined_at"?: string,"muted_until"?: string | null,"role"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_members_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"groups": {
                  Row: {
                    "created_at": string,"denomination": string | null,"description": string,"id": string,"name": string,"owner_id": string | null,"rules": string,"slug": string,"visibility": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"denomination"?: string | null,"description"?: string,"id"?: string,"name": string,"owner_id"?: string | null,"rules"?: string,"slug": string,"visibility": string
                  }
                  Update: {
                    "created_at"?: string,"denomination"?: string | null,"description"?: string,"id"?: string,"name"?: string,"owner_id"?: string | null,"rules"?: string,"slug"?: string,"visibility"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "groups_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"inbox_items": {
                  Row: {
                    "created_at": string,"data": NonNullable<Json>,"debate_id": string | null,"id": string,"kind": string,"read_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"data"?: NonNullable<Json>,"debate_id"?: string | null,"id"?: string,"kind": string,"read_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"data"?: NonNullable<Json>,"debate_id"?: string | null,"id"?: string,"kind"?: string,"read_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "inbox_items_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inbox_items_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_reminders_due"
      referencedColumns: ["debate_id"]
    },{
      foreignKeyName: "inbox_items_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inbox_items_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"moderation_actions": {
                  Row: {
                    "action": string,"actor_id": string | null,"actor_username": string,"created_at": string,"expires_at": string | null,"group_id": string | null,"group_name": string | null,"id": string,"is_global": boolean,"reason": string | null,"target_user_id": string | null,"target_username": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"actor_username": string,"created_at"?: string,"expires_at"?: string | null,"group_id"?: string | null,"group_name"?: string | null,"id"?: string,"is_global": boolean,"reason"?: string | null,"target_user_id"?: string | null,"target_username"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"actor_username"?: string,"created_at"?: string,"expires_at"?: string | null,"group_id"?: string | null,"group_name"?: string | null,"id"?: string,"is_global"?: boolean,"reason"?: string | null,"target_user_id"?: string | null,"target_username"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "moderation_actions_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "moderation_actions_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "moderation_actions_target_user_id_fkey"
      columns: ["target_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notices": {
                  Row: {
                    "acknowledged_at": string | null,"created_at": string,"id": string,"kind": string,"message": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "acknowledged_at"?: string | null,"created_at"?: string,"id"?: string,"kind"?: string,"message": string,"user_id": string
                  }
                  Update: {
                    "acknowledged_at"?: string | null,"created_at"?: string,"id"?: string,"kind"?: string,"message"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notices_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"posts": {
                  Row: {
                    "author_id": string | null,"body": string | null,"created_at": string,"edited_at": string | null,"former_author_id": string | null,"group_id": string | null,"id": string,"kind": string,"reading_date": string | null,"reference": string | null,"removed_at": string | null,"removed_by": string | null,"title": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"body"?: string | null,"created_at"?: string,"edited_at"?: string | null,"former_author_id"?: string | null,"group_id"?: string | null,"id"?: string,"kind": string,"reading_date"?: string | null,"reference"?: string | null,"removed_at"?: string | null,"removed_by"?: string | null,"title"?: string | null
                  }
                  Update: {
                    "author_id"?: string | null,"body"?: string | null,"created_at"?: string,"edited_at"?: string | null,"former_author_id"?: string | null,"group_id"?: string | null,"id"?: string,"kind"?: string,"reading_date"?: string | null,"reference"?: string | null,"removed_at"?: string | null,"removed_by"?: string | null,"title"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "posts_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "posts_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "posts_removed_by_fkey"
      columns: ["removed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "bio": string | null,"created_at": string,"denomination": string | null,"denomination_detail": string | null,"display_name": string,"id": string,"is_demo": boolean,"is_site_admin": boolean,"timezone": string,"username": string,"username_changed_at": string | null,"weekly_goal": number
                  }
                  ComputedFields: never
                  Insert: {
                    "bio"?: string | null,"created_at"?: string,"denomination"?: string | null,"denomination_detail"?: string | null,"display_name": string,"id": string,"is_demo"?: boolean,"is_site_admin"?: boolean,"timezone"?: string,"username": string,"username_changed_at"?: string | null,"weekly_goal"?: number
                  }
                  Update: {
                    "bio"?: string | null,"created_at"?: string,"denomination"?: string | null,"denomination_detail"?: string | null,"display_name"?: string,"id"?: string,"is_demo"?: boolean,"is_site_admin"?: boolean,"timezone"?: string,"username"?: string,"username_changed_at"?: string | null,"weekly_goal"?: number
                  }
                  Relationships: [
                    
                  ]
                },"protestant_denominations": {
                  Row: {
                    "created_at": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"name": string
                  }
                  Update: {
                    "created_at"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"reactions": {
                  Row: {
                    "created_at": string,"kind": string,"post_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"kind"?: string,"post_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"kind"?: string,"post_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reactions_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "feed_posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reactions_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reactions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reports": {
                  Row: {
                    "comment_id": string | null,"content_snapshot": string,"created_at": string,"group_id": string | null,"id": string,"is_global": boolean,"note": string | null,"post_id": string | null,"reason": string,"reporter_id": string | null,"reporter_username": string,"resolved_at": string | null,"resolved_by": string | null,"status": string,"target_user_id": string | null,"target_username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comment_id"?: string | null,"content_snapshot"?: string,"created_at"?: string,"group_id"?: string | null,"id"?: string,"is_global": boolean,"note"?: string | null,"post_id"?: string | null,"reason": string,"reporter_id"?: string | null,"reporter_username": string,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: string,"target_user_id"?: string | null,"target_username": string
                  }
                  Update: {
                    "comment_id"?: string | null,"content_snapshot"?: string,"created_at"?: string,"group_id"?: string | null,"id"?: string,"is_global"?: boolean,"note"?: string | null,"post_id"?: string | null,"reason"?: string,"reporter_id"?: string | null,"reporter_username"?: string,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: string,"target_user_id"?: string | null,"target_username"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_comment_id_fkey"
      columns: ["comment_id"]
isOneToOne: false
      referencedRelation: "comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_comment_id_fkey"
      columns: ["comment_id"]
isOneToOne: false
      referencedRelation: "feed_comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "feed_posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_target_user_id_fkey"
      columns: ["target_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "debate_action_log": {
                  Row: {
                    "action": string,"actor_username": string,"created_at": string,"debate_id": string | null,"id": string,"statement": string | null,"target_username": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "debate_actions_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_actions_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_reminders_due"
      referencedColumns: ["debate_id"]
    },{
      foreignKeyName: "debate_actions_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debates"
      referencedColumns: ["id"]
    }
                  ]
                },"debate_comments_view": {
                  Row: {
                    "author_id": string | null,"author_name": string | null,"author_username": string | null,"body": string | null,"created_at": string,"debate_id": string,"deleted": boolean | null,"id": string,"point_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "debate_comments_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_comments_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_comments_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_reminders_due"
      referencedColumns: ["debate_id"]
    },{
      foreignKeyName: "debate_comments_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_comments_point_id_fkey"
      columns: ["point_id"]
isOneToOne: false
      referencedRelation: "debate_points"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_comments_point_id_fkey"
      columns: ["point_id"]
isOneToOne: false
      referencedRelation: "debate_points_view"
      referencedColumns: ["id"]
    }
                  ]
                },"debate_former_people": {
                  Row: {
                    "debate_id": string,"display_name": string,"side": string,"user_id": string,"username": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "debate_members_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_members_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_reminders_due"
      referencedColumns: ["debate_id"]
    },{
      foreignKeyName: "debate_members_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"debate_list": {
                  Row: {
                    "affirmative_count": number | null,"background": string | null,"closed_at": string | null,"created_at": string,"deadline": string | null,"declined_count": number,"i_can_moderate": boolean | null,"i_left": boolean | null,"i_was_removed": boolean | null,"id": string,"is_hidden": boolean,"is_private": boolean,"my_role": string | null,"my_side": string | null,"negative_count": number | null,"only_by_report": boolean | null,"outcome": string | null,"owner_id": string | null,"owner_name": string | null,"owner_side": string,"owner_username": string | null,"phase": string,"starts_at": string,"statement": string,"team_size": number,"turn_hours": number,"turn_no": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "debates_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"debate_open_requests": {
                  Row: {
                    "as_captain": boolean,"created_at": string,"debate_id": string,"display_name": string,"i_answer_for_side": boolean | null,"id": string,"is_mine": boolean | null,"kind": string,"reason": string | null,"side": string,"user_id": string,"username": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "debate_requests_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_requests_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_reminders_due"
      referencedColumns: ["debate_id"]
    },{
      foreignKeyName: "debate_requests_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_requests_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"debate_open_votes": {
                  Row: {
                    "debate_id": string,"i_started": boolean | null,"id": string,"my_ballot": boolean | null,"reason": string,"side": string,"started_name": string,"target_id": string,"target_name": string,"voters": number | null,"yes_count": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "debate_votes_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_votes_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_reminders_due"
      referencedColumns: ["debate_id"]
    },{
      foreignKeyName: "debate_votes_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_votes_target_id_fkey"
      columns: ["target_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"debate_penalty_list": {
                  Row: {
                    "display_name": string,"given_at": string,"is_ban": boolean,"until": string | null,"user_id": string,"username": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "debate_penalties_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"debate_people": {
                  Row: {
                    "debate_id": string,"display_name": string,"joined_at": string,"role": string,"side": string,"user_id": string,"username": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "debate_members_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_members_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_reminders_due"
      referencedColumns: ["debate_id"]
    },{
      foreignKeyName: "debate_members_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"debate_points_view": {
                  Row: {
                    "approved_name": string | null,"author_id": string | null,"author_name": string | null,"author_username": string | null,"body": string | null,"debate_id": string,"id": string,"is_taken_down": boolean | null,"round": number | null,"sent_at": string,"side": string,"turn_no": number
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "debate_points_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_points_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_points_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_reminders_due"
      referencedColumns: ["debate_id"]
    },{
      foreignKeyName: "debate_points_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debates"
      referencedColumns: ["id"]
    }
                  ]
                },"debate_reminders_due": {
                  Row: {
                    "deadline": string | null,"debate_id": string,"side": string,"turn_no": number | null,"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "debate_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"debate_removed_text": {
                  Row: {
                    "action_id": string | null,"body": string | null,"id": string | null,"kind": string | null,"side": string | null,"turn_no": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"debate_report_queue": {
                  Row: {
                    "both_sides_filled": boolean | null,"can_open": boolean | null,"comment_id": string | null,"created_at": string,"debate_id": string | null,"id": string,"is_hidden": boolean | null,"kind": string,"note": string | null,"phase": string | null,"point_id": string | null,"reason": string | null,"reporter_username": string,"snapshot": string,"statement": string | null,"target_user_id": string | null,"target_username": string,"thing_id": string,"thing_state": string | null,"turn_no": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "debate_reports_comment_id_fkey"
      columns: ["comment_id"]
isOneToOne: false
      referencedRelation: "debate_comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_reports_comment_id_fkey"
      columns: ["comment_id"]
isOneToOne: false
      referencedRelation: "debate_comments_view"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_reports_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_reports_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_reminders_due"
      referencedColumns: ["debate_id"]
    },{
      foreignKeyName: "debate_reports_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_reports_point_id_fkey"
      columns: ["point_id"]
isOneToOne: false
      referencedRelation: "debate_points"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_reports_point_id_fkey"
      columns: ["point_id"]
isOneToOne: false
      referencedRelation: "debate_points_view"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_reports_target_user_id_fkey"
      columns: ["target_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"feed_comments": {
                  Row: {
                    "author_display_name": string | null,"author_id": string | null,"author_username": string | null,"body": string | null,"can_moderate": boolean | null,"created_at": string,"edited_at": string | null,"id": string,"post_id": string,"removed": boolean | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "comments_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "feed_posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    }
                  ]
                },"feed_posts": {
                  Row: {
                    "author_display_name": string | null,"author_id": string | null,"author_username": string | null,"body": string | null,"can_moderate": boolean | null,"comment_count": number | null,"created_at": string,"edited_at": string | null,"group_id": string | null,"group_name": string | null,"group_slug": string | null,"id": string,"kind": string,"reacted_by_me": boolean | null,"reaction_count": number | null,"reading_date": string | null,"reference": string | null,"removed": boolean | null,"title": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "posts_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "posts_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"my_draft": {
                  Row: {
                    "body": string,"debate_id": string,"locked_by": string | null,"locked_name": string | null,"locked_until": string | null,"ready_by": string | null,"ready_name": string | null,"side": string,"turn_no": number,"updated_at": string,"updated_by": string | null,"updated_name": string | null,"version": number
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "debate_drafts_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_drafts_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_reminders_due"
      referencedColumns: ["debate_id"]
    },{
      foreignKeyName: "debate_drafts_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_drafts_ready_by_fkey"
      columns: ["ready_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_drafts_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_members_user_id_fkey"
      columns: ["locked_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"my_draft_versions": {
                  Row: {
                    "body": string,"debate_id": string,"id": string,"saved_at": string,"saved_name": string | null,"turn_no": number
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "debate_draft_versions_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debate_draft_versions_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debate_reminders_due"
      referencedColumns: ["debate_id"]
    },{
      foreignKeyName: "debate_draft_versions_debate_id_fkey"
      columns: ["debate_id"]
isOneToOne: false
      referencedRelation: "debates"
      referencedColumns: ["id"]
    }
                  ]
                },"my_tasks": {
                  Row: {
                    "as_captain": boolean | null,"debate_id": string | null,"due_at": string | null,"kind": string | null,"name": string | null,"reason": string | null,"request_id": string | null,"side": string | null,"statement": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"my_updates": {
                  Row: {
                    "created_at": string | null,"data": Json | null,"debate_id": string | null,"id": string | null,"kind": string | null,"message": string | null,"read_at": string | null,"statement": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "acknowledge_notice":
{ Args: { "id": string }; Returns: undefined
                           },
"add_comment":
{ Args: { "body": string,"post_id": string }; Returns: {
              "author_id": string | null,
"body": string,
"created_at": string,
"edited_at": string | null,
"former_author_id": string | null,
"id": string,
"post_id": string,
"removed_at": string | null,
"removed_by": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "comments"
        isOneToOne: true
        isSetofReturn: false
      } },
"add_debate_comment":
{ Args: { "body": string,"point_id": string }; Returns: undefined
                           },
"advance_debate":
{ Args: { "did": string }; Returns: undefined
                           },
"am_demo":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"am_site_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"answer_request":
{ Args: { "accept": boolean,"drop_call_out"?: boolean,"request_id": string }; Returns: undefined
                           },
"apply_debate_penalty":
{ Args: { "kind": string,"uid": string }; Returns: undefined
                           },
"assert_can_debate":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"assert_can_moderate":
{ Args: { "actor": string,"gid": string,"target": string }; Returns: undefined
                           },
"assert_can_participate":
{ Args: { "gid": string,"kind": string,"uid": string }; Returns: undefined
                           },
"assert_can_take_part":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"assert_can_write":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"assert_has_room":
{ Args: { "uid": string }; Returns: undefined
                           },
"assert_my_turn":
{ Args: { "d": Omit<Database["public"]['Tables']["debates"]['Row'], Database["public"]['Tables']["debates"]['ComputedFields']>,"turn": number,"uid": string }; Returns: string
                           },
"assert_not_started":
{ Args: { "d": Omit<Database["public"]['Tables']["debates"]['Row'], Database["public"]['Tables']["debates"]['ComputedFields']> }; Returns: undefined
                           },
"assert_sendable":
{ Args: { "f": Omit<Database["public"]['Tables']["debate_drafts"]['Row'], Database["public"]['Tables']["debate_drafts"]['ComputedFields']>,"version": number }; Returns: undefined
                           },
"assert_words":
{ Args: { "max_chars": number,"max_words": number,"t": string }; Returns: undefined
                           },
"ban_user":
{ Args: { "group_id": string,"reason": string,"uid": string }; Returns: undefined
                           },
"block_user":
{ Args: { "uid": string }; Returns: undefined
                           },
"can_answer_for_side":
{ Args: { "did": string,"side": string,"uid": string }; Returns: boolean
                           },
"can_moderate_debate":
{ Args: { "did": string,"uid": string }; Returns: boolean
                           },
"can_moderate_group":
{ Args: { "gid": string,"uid": string }; Returns: boolean
                           },
"can_moderate_space":
{ Args: { "gid": string,"uid": string }; Returns: boolean
                           },
"can_read_debate":
{ Args: { "did": string,"uid": string }; Returns: boolean
                           },
"can_read_group":
{ Args: { "gid": string,"uid": string }; Returns: boolean
                           },
"can_read_post":
{ Args: { "pid": string,"uid": string }; Returns: boolean
                           },
"can_try_reminder":
{ Args: { "attempts": number,"claimed_at": string }; Returns: boolean
                           },
"cancel_debate":
{ Args: { "id": string }; Returns: undefined
                           },
"cancel_upcoming":
{ Args: { "actor": string,"did": string }; Returns: undefined
                           },
"cast_ballot":
{ Args: { "agrees": boolean,"vote_id": string }; Returns: string
                           },
"change_username":
{ Args: { "new_name": string }; Returns: string
                           },
"check_in":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"claim_debate_reminders":
{ Args: Record<PropertyKey, never>; Returns: {
              "deadline": string,"debate_id": string,"display_name": string,"email": string,"id": string,"is_closing": boolean,"is_hidden": boolean,"side": string,"statement": string,"timezone": string
            }[]
                           },
"close_debate":
{ Args: { "did": string,"outcome": string }; Returns: undefined
                           },
"close_report":
{ Args: { "r": Omit<Database["public"]['Tables']["debate_reports"]['Row'], Database["public"]['Tables']["debate_reports"]['ComputedFields']>,"uid": string,"verdict": string }; Returns: undefined
                           },
"create_debate":
{ Args: { "background": string,"is_hidden": boolean,"is_private": boolean,"owner_side": string,"starts_at": string,"statement": string,"team_size": number,"turn_hours": number }; Returns: string
                           },
"create_general_post":
{ Args: { "body": string,"group_id": string,"title": string }; Returns: {
              "author_id": string | null,
"body": string | null,
"created_at": string,
"edited_at": string | null,
"former_author_id": string | null,
"group_id": string | null,
"id": string,
"kind": string,
"reading_date": string | null,
"reference": string | null,
"removed_at": string | null,
"removed_by": string | null,
"title": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "posts"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_group":
{ Args: { "denomination": string,"description": string,"name": string,"rules": string,"visibility": string }; Returns: {
              "created_at": string,
"denomination": string | null,
"description": string,
"id": string,
"name": string,
"owner_id": string | null,
"rules": string,
"slug": string,
"visibility": string
            }
                          SetofOptions: {
        from: "*"
        to: "groups"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_invite":
{ Args: { "days"?: number,"gid": string }; Returns: string
                           },
"create_reading_post":
{ Args: { "body": string,"group_ids": (string)[],"read_ref"?: string,"to_global": boolean }; Returns: {
              "author_id": string | null,
"body": string | null,
"created_at": string,
"edited_at": string | null,
"former_author_id": string | null,
"group_id": string | null,
"id": string,
"kind": string,
"reading_date": string | null,
"reference": string | null,
"removed_at": string | null,
"removed_by": string | null,
"title": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "posts"
        isOneToOne: false
        isSetofReturn: true
      } },
"debate_captain":
{ Args: { "did": string,"side": string }; Returns: string
                           },
"debate_penalty":
{ Args: { "uid": string }; Returns: string
                           },
"debate_reminder_room":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"debate_reminders_tick":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"debate_reports_for_others":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"debate_seats_taken":
{ Args: { "did": string,"side": string }; Returns: number
                           },
"debates_cleanup":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"debates_on":
{ Args: { "uid": string }; Returns: boolean
                           },
"debates_tick":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"delete_comment":
{ Args: { "id": string }; Returns: undefined
                           },
"delete_debate_comment":
{ Args: { "id": string }; Returns: undefined
                           },
"delete_group":
{ Args: { "gid": string,"reason": string }; Returns: undefined
                           },
"delete_my_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"delete_post":
{ Args: { "id": string }; Returns: undefined
                           },
"delete_reported":
{ Args: { "report_id": string }; Returns: undefined
                           },
"drop_member":
{ Args: { "did": string,"how"?: string,"uid": string }; Returns: undefined
                           },
"edit_comment":
{ Args: { "body": string,"id": string }; Returns: undefined
                           },
"edit_post":
{ Args: { "body": string,"id": string,"title": string }; Returns: undefined
                           },
"end_removal_vote":
{ Args: { "vote_id": string }; Returns: undefined
                           },
"finish_debate_reminder":
{ Args: { "error"?: string,"id": string }; Returns: undefined
                           },
"friends_read_today":
{ Args: Record<PropertyKey, never>; Returns: {
              "checked_in_at": string,"display_name": string,"user_id": string,"username": string
            }[]
                           },
"global_restriction":
{ Args: { "uid": string }; Returns: string
                           },
"group_role":
{ Args: { "gid": string,"uid": string }; Returns: string
                           },
"has_open_report":
{ Args: { "did": string }; Returns: boolean
                           },
"i_can_moderate_debate":
{ Args: { "did": string }; Returns: boolean
                           },
"i_can_moderate_group":
{ Args: { "gid": string }; Returns: boolean
                           },
"i_can_read_debate":
{ Args: { "did": string }; Returns: boolean
                           },
"i_can_read_group":
{ Args: { "gid": string }; Returns: boolean
                           },
"i_can_use_debates":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"inbox_notify":
{ Args: { "data"?: Json,"did": string,"kind": string,"uid": string }; Returns: undefined
                           },
"invite_preview":
{ Args: { "invite_code": string }; Returns: {
              "group_id": string,"group_name": string,"slug": string,"valid": boolean
            }[]
                           },
"invite_to_debate":
{ Args: { "as_captain": boolean,"debate_id": string,"side": string,"username": string }; Returns: undefined
                           },
"is_active_member":
{ Args: { "gid": string,"uid": string }; Returns: boolean
                           },
"is_debate_tester":
{ Args: { "uid": string }; Returns: boolean
                           },
"is_demo":
{ Args: { "uid": string }; Returns: boolean
                           },
"is_site_admin":
{ Args: { "uid": string }; Returns: boolean
                           },
"is_valid_timezone":
{ Args: { "tz": string }; Returns: boolean
                           },
"join_public_group":
{ Args: { "gid": string }; Returns: undefined
                           },
"leave_debate":
{ Args: { "debate_id": string }; Returns: undefined
                           },
"leave_group":
{ Args: { "gid": string }; Returns: undefined
                           },
"lift_debate_penalty":
{ Args: { "uid": string }; Returns: undefined
                           },
"lock_debate":
{ Args: { "did": string,"uid": string }; Returns: {
              "background": string | null,
"closed_at": string | null,
"created_at": string,
"deadline": string | null,
"declined_count": number,
"id": string,
"is_hidden": boolean,
"is_private": boolean,
"is_test": boolean,
"outcome": string | null,
"owner_id": string | null,
"owner_side": string,
"phase": string,
"removed_at": string | null,
"starts_at": string,
"statement": string,
"team_size": number,
"turn_hours": number,
"turn_no": number | null
            }
                          SetofOptions: {
        from: "*"
        to: "debates"
        isOneToOne: true
        isSetofReturn: false
      } },
"lock_to_moderate":
{ Args: { "did": string,"uid": string }; Returns: {
              "background": string | null,
"closed_at": string | null,
"created_at": string,
"deadline": string | null,
"declined_count": number,
"id": string,
"is_hidden": boolean,
"is_private": boolean,
"is_test": boolean,
"outcome": string | null,
"owner_id": string | null,
"owner_side": string,
"phase": string,
"removed_at": string | null,
"starts_at": string,
"statement": string,
"team_size": number,
"turn_hours": number,
"turn_no": number | null
            }
                          SetofOptions: {
        from: "*"
        to: "debates"
        isOneToOne: true
        isSetofReturn: false
      } },
"log_action":
{ Args: { "act": string,"actor": string,"expires"?: string,"gid": string,"target": string,"why": string }; Returns: undefined
                           },
"log_debate_action":
{ Args: { "act": string,"actor": string,"did": string,"target_name"?: string }; Returns: string
                           },
"mark_draft_ready":
{ Args: { "debate_id": string,"turn": number,"version": number }; Returns: undefined
                           },
"mark_updates_read":
{ Args: { "seen"?: string }; Returns: undefined
                           },
"mute_user":
{ Args: { "days": number,"group_id": string,"uid": string }; Returns: undefined
                           },
"my_debate_emails":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"my_debate_penalty":
{ Args: Record<PropertyKey, never>; Returns: {
              "kind": string,"until": string
            }[]
                           },
"my_group_role":
{ Args: { "gid": string }; Returns: string
                           },
"my_side_in":
{ Args: { "did": string,"uid": string }; Returns: string
                           },
"penalise_from_report":
{ Args: { "kind": string,"report_id": string }; Returns: undefined
                           },
"pick_captain":
{ Args: { "at_random": boolean,"did": string,"side": string }; Returns: undefined
                           },
"queue_debate_reminders":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"redeem_invite":
{ Args: { "invite_code": string }; Returns: {
              "created_at": string,
"denomination": string | null,
"description": string,
"id": string,
"name": string,
"owner_id": string | null,
"rules": string,
"slug": string,
"visibility": string
            }
                          SetofOptions: {
        from: "*"
        to: "groups"
        isOneToOne: true
        isSetofReturn: false
      } },
"release_draft":
{ Args: { "debate_id": string }; Returns: undefined
                           },
"reminder_health":
{ Args: Record<PropertyKey, never>; Returns: {
              "is_set_up": boolean,"unsent": number
            }[]
                           },
"remove_comment":
{ Args: { "id": string,"reason": string }; Returns: undefined
                           },
"remove_from_debates":
{ Args: { "uid": string }; Returns: undefined
                           },
"remove_post":
{ Args: { "id": string,"reason": string }; Returns: undefined
                           },
"report_content":
{ Args: { "comment_id": string,"note": string,"post_id": string,"reason": string }; Returns: undefined
                           },
"report_debate":
{ Args: { "debate_id": string,"kind": string,"note": string,"reason": string,"target": string }; Returns: undefined
                           },
"request_to_join":
{ Args: { "debate_id": string,"reason": string,"side": string }; Returns: undefined
                           },
"resolve_debate_report":
{ Args: { "report_id": string,"status": string }; Returns: undefined
                           },
"resolve_report":
{ Args: { "id": string,"status": string }; Returns: undefined
                           },
"restart_debate":
{ Args: { "debate_id": string }; Returns: undefined
                           },
"review_denomination":
{ Args: { "approve": boolean,"request_id": string }; Returns: undefined
                           },
"revoke_invite":
{ Args: { "invite_code": string }; Returns: undefined
                           },
"rewind_debate":
{ Args: { "act": string,"d": Omit<Database["public"]['Tables']["debates"]['Row'], Database["public"]['Tables']["debates"]['ComputedFields']>,"to_turn": number,"uid": string }; Returns: undefined
                           },
"rollback_debate":
{ Args: { "point_id": string }; Returns: undefined
                           },
"save_draft":
{ Args: { "base_version": number,"body": string,"debate_id": string,"keep_copy"?: boolean,"turn": number }; Returns: number
                           },
"send_point":
{ Args: { "debate_id": string,"turn": number,"version": number }; Returns: undefined
                           },
"set_chapters_read":
{ Args: { "book": string,"chapters": (number)[],"is_read": boolean }; Returns: undefined
                           },
"set_debate_emails":
{ Args: { "wanted": boolean }; Returns: undefined
                           },
"set_denomination":
{ Args: { "denom": string,"detail": string }; Returns: string
                           },
"set_member_role":
{ Args: { "gid": string,"role": string,"uid": string }; Returns: undefined
                           },
"set_todays_reading":
{ Args: { "reading": string }; Returns: undefined
                           },
"set_weekly_goal":
{ Args: { "goal": number }; Returns: undefined
                           },
"settle_vote":
{ Args: { "vote_id": string }; Returns: string
                           },
"similar_debates":
{ Args: { "q": string }; Returns: {
              "id": string,"phase": string,"statement": string
            }[]
                           },
"start_removal_vote":
{ Args: { "debate_id": string,"reason": string,"target": string }; Returns: string
                           },
"start_turn":
{ Args: { "did": string,"turn": number }; Returns: undefined
                           },
"stop_debate":
{ Args: { "debate_id": string }; Returns: undefined
                           },
"take_down_in_debate":
{ Args: { "id": string,"kind": string }; Returns: undefined
                           },
"take_report":
{ Args: { "report_id": string,"uid": string }; Returns: {
              "comment_id": string | null,
"created_at": string,
"debate_id": string | null,
"id": string,
"kind": string,
"note": string | null,
"point_id": string | null,
"reason": string | null,
"reporter_id": string | null,
"reporter_username": string,
"resolved_at": string | null,
"resolved_by": string | null,
"snapshot": string,
"status": string,
"target_user_id": string | null,
"target_username": string,
"thing_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "debate_reports"
        isOneToOne: true
        isSetofReturn: false
      } },
"toggle_reaction":
{ Args: { "post_id": string }; Returns: boolean
                           },
"transfer_ownership":
{ Args: { "gid": string,"new_owner": string }; Returns: undefined
                           },
"turn_round":
{ Args: { "turn_no": number }; Returns: number
                           },
"turn_side":
{ Args: { "turn_no": number }; Returns: string
                           },
"unban_user":
{ Args: { "group_id": string,"uid": string }; Returns: undefined
                           },
"unblock_user":
{ Args: { "uid": string }; Returns: undefined
                           },
"undo_check_in":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"update_group":
{ Args: { "denomination": string,"description": string,"gid": string,"name": string,"rules": string }; Returns: undefined
                           },
"user_today":
{ Args: { "uid": string }; Returns: string
                           },
"username_available":
{ Args: { "name": string }; Returns: boolean
                           },
"username_of":
{ Args: { "uid": string }; Returns: string
                           },
"warn_user":
{ Args: { "group_id": string,"message": string,"uid": string }; Returns: undefined
                           },
"week_start":
{ Args: { "d": string }; Returns: string
                           },
"withdraw_request":
{ Args: { "request_id": string }; Returns: undefined
                           },
"word_count":
{ Args: { "t": string }; Returns: number
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
