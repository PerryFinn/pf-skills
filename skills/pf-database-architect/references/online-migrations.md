# PostgreSQL 在线迁移

## 先确定锁持有多久

多数 `ALTER TABLE` 需要 `ACCESS EXCLUSIVE` 锁。即使改动本身很快，只要它在长查询后面等锁，后续访问也可能跟着排队。先核对表规模、写入频率、执行器的事务包装和滚动发布方式。规模未知时，按繁忙表设计。

每个需要锁的迁移文件都在执行 DDL 前设置 `lock_timeout = '5s'`，包括 `NOT VALID` 和 `USING INDEX` 等短时操作。非并发语句还应按实际工作量设置 `statement_timeout`。事务内使用 `SET LOCAL`；事务外使用 `SET`，结束后 `RESET`，失败时也要在复用连接前恢复设置，或关闭本次专用连接。短时 DDL 和耗时扫描分开提交，让前一步拿到的强锁及时释放。每个阶段都应能安全重试或从已知状态继续。

## 加列与改类型

- PostgreSQL 11+ 给普通表增加可空列，或增加默认值为常量或 `now()` 的列，通常可以跳过表重写。默认值用于旧行时，`now()` 表示迁移时刻。使用 `gen_random_uuid()` 等易变默认值、标识列或存储生成列时，要预估全表重写成本。
- 将 `integer` 改成 `bigint` 通常会重写表。大表优先用新列分批迁移。扩大 `varchar(n)` 长度、改成 `text`，或保持 `numeric` 的小数位数不变而提高精度等操作，可能省去表重写，仍需核对目标版本、依赖索引和加锁时间。

## 给存量数据补约束

对普通表新增 `CHECK` 或外键时，可先用 `NOT VALID` 建立约束并提交。此时新的插入和更新已经要满足约束。随后在独立事务执行 `VALIDATE CONSTRAINT` 扫描历史行，通常允许普通读写继续。分区表要先核对目标版本支持的约束操作。[PostgreSQL ALTER TABLE](https://www.postgresql.org/docs/16/sql-altertable.html)

例如，要把已有的 `invoices.account_id` 设为必填，先让所有写入端提供有效值并分批补齐历史空值，再按以下三个事务执行。若执行器按文件包裹事务，将每段放在单独的迁移文件中，由执行器负责 `BEGIN` 和 `COMMIT`。下列短时 DDL 的 `30s` 和历史数据校验的 `10min` 都是示例时限，应按实际工作量调整。

```sql
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
ALTER TABLE invoices ADD CONSTRAINT invoices_account_nn
    CHECK (account_id IS NOT NULL) NOT VALID;
COMMIT;

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '10min';
ALTER TABLE invoices VALIDATE CONSTRAINT invoices_account_nn;
COMMIT;

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
ALTER TABLE invoices ALTER COLUMN account_id SET NOT NULL;
ALTER TABLE invoices DROP CONSTRAINT invoices_account_nn;
COMMIT;
```

PostgreSQL 12+ 可利用已经验证的检查约束跳过 `SET NOT NULL` 的全表扫描，因此在必填属性设置成功后，再用另一条语句移除临时约束。

## 并发建索引与唯一约束

繁忙的普通表使用 `CREATE INDEX CONCURRENTLY`。它要求在事务块外执行，所以需为该迁移关闭执行器的自动事务。失败后检查 `pg_index.indisvalid`，确认索引是本次留下的无效对象，再在事务外执行 `DROP INDEX CONCURRENTLY` 并重试。唯一索引还要先处理造成失败的重复值。[PostgreSQL 并发建索引](https://www.postgresql.org/docs/16/sql-createindex.html#SQL-CREATEINDEX-CONCURRENTLY)

例如，给存量发票表增加“同账户内发票号唯一”的约束，可先在同一专用连接上、事务外单独执行下列语句。若建索引失败，复用连接前仍需恢复设置，或关闭这条专用连接。

```sql
SET lock_timeout = '5s';
CREATE UNIQUE INDEX CONCURRENTLY invoices_account_number_uq
    ON invoices (account_id, invoice_no);
RESET lock_timeout;
```

索引有效后，在设置了锁等待和语句执行时限的短事务中挂接约束。执行器按文件包裹事务时，由执行器负责 `BEGIN` 和 `COMMIT`。此方式适用于使用普通列、默认排序且覆盖全表的唯一 B-tree 索引。表达式索引和部分唯一索引可直接保留为索引。

```sql
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
ALTER TABLE invoices ADD CONSTRAINT invoices_account_number_uq
    UNIQUE USING INDEX invoices_account_number_uq;
COMMIT;
```

## 滚动发布中的改名、换类型与删除

列或整张表的改名、删除，以及列类型变更，都不能在旧应用、后台任务或定时作业仍依赖旧结构时一步完成。使用 expand/contract（先扩展、后收缩），按应用与数据库的兼容顺序拆分发布。以把 `orders.total` 改名为 `amount` 为例：

1. **先扩展**。新增 `amount`，保留旧列。确保新旧版本运行期间写入都能同步到新列。若仍有只写旧列的程序，可用触发器同步，或等所有写入端完成双写发布再开始回填。
2. **分批回填**。在结构迁移之外按主键范围更新，控制每批事务大小并记录进度。回填只处理待迁移行，重试时保留应用已经写入的新值。
3. **切换读取**。核对新旧数据一致后发布读取新列的版本。保留约定的双写窗口，让应用还能退回旧版本。
4. **最后收缩**。确认旧版本、后台任务和定时作业均已停止依赖旧列，再停写旧列，在后续发布中删除它。删除列或表会丢失其中的数据，不能仅靠重新建列或建表恢复。删除前写明数据恢复方式。执行器支持 `down` 时提供适用的回退步骤，明确哪些数据需要从备份恢复。
