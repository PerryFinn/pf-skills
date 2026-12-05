# 多租户隔离

通常从共享表加行级安全（RLS）开始。法规要求数据驻留、需要独立的隔离边界或租户必须定制结构时，再评估每租户一个 schema 或数据库，并计入连接数、逐租户迁移和备份恢复的成本。

## 让引用也属于同一租户

每张租户业务表直接保存非空的 `tenant_id` 并关联租户表。父表提供 `(tenant_id, id)` 唯一键，子表同时引用租户和父记录。这样，工单即使拿到了另一租户的项目编号，数据库也会拒绝这段关系。以下示例假设 `projects` 和 `tickets` 是新建的空表。

```sql
ALTER TABLE projects
    ADD CONSTRAINT projects_tenant_id_uq UNIQUE (tenant_id, id);

ALTER TABLE tickets
    ADD CONSTRAINT tickets_project_fk
    FOREIGN KEY (tenant_id, project_id)
    REFERENCES projects (tenant_id, id) ON DELETE RESTRICT;

CREATE INDEX tickets_tenant_project_idx ON tickets (tenant_id, project_id);
```

如果业务要求删除项目后保留工单，让 `project_id` 可空。在 PostgreSQL 15+ 可用 `ON DELETE SET NULL (project_id)` 只清除项目引用，保留租户归属。租户内的唯一键和常用查询索引通常以 `tenant_id` 开头，全局登录标识按全局规则约束。

## 按应用的真实身份配置 RLS

对每张租户业务表启用 RLS 并使用 `FORCE ROW LEVEL SECURITY`，让表所有者也受策略约束。运行应用的角色使用 `NOSUPERUSER NOBYPASSRLS`，只授予所需的表和列权限。以下以工单表和已有角色 `app_runtime` 为例。

```sql
ALTER TABLE tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE tickets FORCE ROW LEVEL SECURITY;

CREATE POLICY tickets_by_tenant ON tickets
    FOR ALL TO app_runtime
    USING (
        tenant_id = (
            SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::bigint
        )
    );
```

这里的租户键是 `bigint`，实际项目按列类型转换。`current_setting` 的第二个参数处理从未设置的值，`NULLIF` 处理连接复用后可能出现的空串。两种情况都看不到租户数据。这条 `FOR ALL` 策略省略 `WITH CHECK` 时，写入的新行也要满足相同条件。读写规则有差异时显式写出 `WITH CHECK`。[PostgreSQL 行级安全](https://www.postgresql.org/docs/16/ddl-rowsecurity.html)

先在服务端核实当前用户的租户成员身份，再从该身份取得租户号。应用开启事务，通过驱动绑定参数执行 `SELECT set_config('app.current_tenant_id', $1::text, true)`，随后在同一事务、同一连接上执行业务读写。最后一个参数使设置在事务结束时失效，适用于事务级连接池。若终端用户可直接提交 SQL，策略应使用数据库或平台能验证的身份。

应用通过视图访问租户表时，核对视图使用谁的权限。在 PostgreSQL 15+，需要沿用调用者的底表权限和 RLS 时，为视图设置 `WITH (security_invoker = true)`，并授予调用者必要的底表权限。[PostgreSQL 视图权限](https://www.postgresql.org/docs/16/sql-createview.html)

## 在临时数据库里证明隔离生效

1. 准备两个租户，各自有可辨认的项目和工单。切换到与应用权限一致的角色。若应用实际以表所有者身份连接，也要覆盖这个身份。
2. 分别设置两个租户，在每张租户表和应用视图上读取数据，核对返回的具体主键。合法的同租户写入应成功。
3. 在租户 A 的上下文里写入标记为 B 的工单，确认由 RLS 拒绝。再保留工单的租户 A，用它引用 B 的项目，确认由复合外键拒绝。把预期失败的操作放在独立事务或保存点里，以便分别检查拒绝原因。
4. 用刚提交的同一连接再开启事务，省略租户设置，每张租户表都应返回零行。
