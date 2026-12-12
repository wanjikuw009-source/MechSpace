import django.db.models.deletion
from django.db import migrations, models
from django.db.models import Q


def populate_report_targets(apps, schema_editor):
    QuestionReport = apps.get_model('community', 'QuestionReport')
    database = schema_editor.connection.alias

    reports = QuestionReport.objects.using(database).select_related(
        'question', 'answer',
    )
    for report in reports.iterator():
        if report.question_id:
            report.target_type = 'question'
            report.target_id = report.question_id
            report.target_snapshot = report.question.title[:1000]
        else:
            report.target_type = 'answer'
            report.target_id = report.answer_id
            report.target_snapshot = report.answer.body[:1000]
        report.save(
            using=database,
            update_fields=('target_type', 'target_id', 'target_snapshot'),
        )


class Migration(migrations.Migration):

    dependencies = [
        ('community', '0001_initial'),
    ]

    operations = [
        migrations.AddField(
            model_name='questionreport',
            name='target_type',
            field=models.CharField(
                choices=[('question', 'Question'), ('answer', 'Answer')],
                max_length=8,
                null=True,
            ),
        ),
        migrations.AddField(
            model_name='questionreport',
            name='target_id',
            field=models.PositiveIntegerField(null=True),
        ),
        migrations.AddField(
            model_name='questionreport',
            name='target_snapshot',
            field=models.CharField(max_length=1000, null=True),
        ),
        migrations.RunPython(populate_report_targets, migrations.RunPython.noop),
        migrations.AlterField(
            model_name='questionreport',
            name='target_type',
            field=models.CharField(
                choices=[('question', 'Question'), ('answer', 'Answer')],
                max_length=8,
            ),
        ),
        migrations.AlterField(
            model_name='questionreport',
            name='target_id',
            field=models.PositiveIntegerField(),
        ),
        migrations.AlterField(
            model_name='questionreport',
            name='target_snapshot',
            field=models.CharField(blank=True, max_length=1000),
        ),
        migrations.AlterField(
            model_name='questionreport',
            name='question',
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name='reports',
                to='community.question',
            ),
        ),
        migrations.AlterField(
            model_name='questionreport',
            name='answer',
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name='reports',
                to='community.answer',
            ),
        ),
        migrations.RemoveConstraint(
            model_name='questionreport',
            name='community_report_exactly_one_target',
        ),
        migrations.AddConstraint(
            model_name='questionreport',
            constraint=models.CheckConstraint(
                condition=(
                    Q(target_type='question', answer__isnull=True)
                    | Q(target_type='answer', question__isnull=True)
                ),
                name='community_report_target_type_matches_relation',
            ),
        ),
    ]
